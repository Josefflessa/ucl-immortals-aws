# Ampliação do Modo Personalizado

Em andamento, a partir da auditoria `modo-personalizado-auditoria.md` e do pedido de 2026-12-02. As alterações são para solo e online e mantêm o modo clássico e a separação de recompensas da conta. Não haverá substituições em partida.

## Critérios gerais

- As configurações escolhidas precisam sobreviver à validação, ao salvamento e compartilhamento e ser aplicadas pela autoridade de cada modo. Modelos antigos mantêm os valores anteriores.
- O editor deve explicar a abrangência dos controles e impedir combinações que travem a campanha. O servidor valida todas as ações no online.
- Alterações de regras internas exigem cobertura de limites e combinações no solo e na sala, incluindo restauração de saves. Animações novas seguem somente em prévia até aprovação.
- As tarefas restantes da auditoria devem ser revisadas por domínio. Mudanças de ranking e recompensas da conta permanecem isoladas por segurança de economia. Novos sistemas esportivos não são presumidos.

## Primeira entrega: créditos por partida (implementada)

- Expor os valores de gol, saldo positivo e partida sem sofrer gol, mais a opção de dar créditos no mata-mata, com as mesmas regras de validação já usadas para vitória, empate e derrota.
- A ativação geral de créditos vale também no online durante o mata-mata. Sem créditos não há pagamento nem atualização desse bônus de sequência no mata-mata, como já acontece no solo.
- Resumos, modelos compartilhados, validação e testes mostram e preservam os valores. O padrão antigo e os modelos antigos não mudam.

## Classificação: pontos da tabela

- Configurar pontos por vitória, empate e derrota na mesa Formato, com padrão 3, 1 e 0. Estes pontos não são créditos da loja.
- A regra vale para tabelas da liga e dos grupos, classificação para mata-mata, tabela parcial da sala e reconstrução ao salvar ou sair. Saves e modelos antigos usam o padrão.
- A validação do servidor limita os valores. O treino e a competição clássica continuam com os pontos oficiais.
- O critério principal de desempate pode ser saldo, gols marcados ou vitórias. Os critérios seguintes mantêm ordem determinística. Aplica-se também aos grupos e ao online.

## Ofertas de cartas na loja

- Pacotes e Caça-Talentos usam apenas as cartas permitidas pelas regras, mesmo quando há menos de quatro opções. Sem cartas elegíveis, a compra não cobra créditos. Ofertas antigas ainda não pagas são refeitas se não respeitarem o pool. Pacotes pagos pendentes continuam resgatáveis.
- Quando o pool não tem cartas no mínimo do Centro de Recrutamento, a oferta registra o mínimo realmente usado. Um novo sorteio também corrige ofertas antigas e mantém a oferta atual se não houver cartas disponíveis. Vale no solo e na sala, sem novas consultas ao D1.
- No online com Álbum, o servidor envia apenas ao dono um resumo das posições e raridades disponíveis. O Álbum congelado não é enviado e a confirmação continua autoritativa no servidor. O resumo é derivado e cacheado, sem consulta ao D1.
- Na montagem automática do Álbum, a atribuição pode realocar cartas preenchidas automaticamente para completar posições concorrentes, preservando as já escolhidas. No draft com pool do Álbum, as opções também verificam se ainda é possível completar o próprio elenco, mesmo sem teto de nota.
- Antes de iniciar a configuração online, o servidor valida o Álbum congelado de cada participante contra as regras da sala e impede a abertura quando alguém não puder jogar com elas. Essa conferência usa os dados já carregados, sem novas consultas ao D1.
- Em Escolher do Álbum, o servidor envia somente ao dono as formações que seu Álbum monta. A tela e o atalho do último time usam esse resumo; a confirmação da formação continua sendo validada no servidor.
- A verificação das formações reaproveita as cartas elegíveis por posição durante o cálculo, mantendo o emparelhamento exato e evitando varrer o Álbum para cada vaga.

## Mural de missões

- A mesa Clube permite ligar ou desligar as missões da competição. O padrão e os modelos antigos mantêm o mural ligado.
- Desligado, nenhum cliente ou sala pode aceitar ou renovar missões e as partidas não concedem seus prêmios. O mural fica oculto, sem apagar o histórico de saves existentes. O projeto permanece com seu nível, mas não muda essa escolha.

## Ainda pendente

- O editor calcula capacidade para até oito participantes comparando posições e procurando uma atribuição distinta para times que usam cada formação. Antes do draft, a sala também confere as formações efetivamente escolhidas em conjunto. Se não couberem, todos voltam à escolha. Essas verificações ainda não provam os tetos individuais no mesmo pool.
- `draftOptionsForRules` ainda relaxa estilo, nota e, como último recurso, escapa do pool. Remover esse fallback requer preservar a conclusão conjunta dos times no servidor e nos saves antigos. Esse passo continua pendente.
- Restantes controles e limites identificados na auditoria, incluindo formato, loja, projetos, bots, cronômetros e regras avançadas. Não estão concluídos por esta entrega.

## Tempo de escolha do draft

- A mesa Montagem permite definir entre 10 e 120 segundos por escolha, em passos de 5. Modelos antigos e o Clássico mantêm 30 segundos.
- O cliente mostra o mesmo tempo que o servidor usa no prazo autoritativo. Na sala, quando a animação já existente de país estiver prevista, o prazo inclui até sua duração completa, para que o jogador tenha o tempo configurado após a revelação. O toque pode antecipar o início da escolha. A escolha do Álbum tem prazo separado, ajustável entre 1 e 15 minutos para a sala.
- Confirmações parciais do Álbum e reconexões de outros participantes não renovam o prazo já em curso. Ao avançar o turno após uma desconexão, o servidor agenda o prazo da próxima escolha.

## Itens da loja

- A mesa Economia permite ligar ou desligar pacotes regulares, Únicas, Caça-Talentos, troca de técnico, Turbinar e remoção de característica individualmente. Modelos antigos e Clássico mantêm todos.
- A regra bloqueia a abertura ou contratação no código compartilhado, também executado pelo servidor. Compras já pagas continuam resgatáveis para não perder créditos.
