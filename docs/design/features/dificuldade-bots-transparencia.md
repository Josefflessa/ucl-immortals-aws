# Transparência da dificuldade dos bots

Pedido de 2026-12-02: retirar o reforço aleatório de atributos aplicado aos titulares dos bots e tornar visível a evolução de força da competição, com números redondos e exatos. A dificuldade escolhida continua a mesma para todos os bots. A curva configurável do Modo Personalizado permanece válida.

O usuário esclareceu que a evolução deve ser aplicada aos atributos dos jogadores dos bots e refletida no Geral exibido, eliminando o multiplicador oculto da força do time. Os mesmos valores devem alimentar todos os lances da partida e aparecer nas cartas e prévias, no solo e online. Calcular a partir dos valores originais a cada fase, sem acumular o bônus ou duplicá-lo após restauração. Registrar os atributos do apito inicial para o replay preservar o que realmente ocorreu.

O usuário confirmou que os atributos e o Geral podem ultrapassar 99. A evolução é aplicada à cópia de cada carta no início da fase e os valores aparecem nas prévias e na partida.

Pontos de integração: `withCampaignProgress` prepara os dois times no solo e no servidor, sem multiplicador adicional na força do time. As prévias usam `useTeams` e `getTeamById` com a mesma projeção. Os replays guardam o percentual em `kickoffCards` e `teamAtKickoff` reconstrói os atributos, sem inventar evolução para resultados antigos. A referência do motor é atualizada junto com a mudança.

Critérios: o bônus exibido deve usar a mesma regra e o mesmo momento da partida no solo e online, sem inventar valores ou consumir aleatoriedade. Os percentuais devem ser inteiros e exatos no motor, não apenas arredondados visualmente. A curva foi reduzida para aproximar o efeito nas partidas da regra anterior, pois os atributos influenciam os duelos além da força da equipe. Saves antigos permanecem legíveis, sem reescrever elencos já gerados. Confirmar limites, formatos, treino, telas de celular e computador, replay e testes de referência antes de concluir.

Pedido de 2026-12-02: o aviso "Evolução dos bots nesta fase" saiu da tela da rodada. O bônus aparece só na visão do time do bot (`MatchFieldView`) e nas próprias cartas.
