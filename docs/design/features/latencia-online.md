# Latência online

Os convites de sala são persistidos no D1 e avisados por uma conexão WebSocket por conta enquanto o jogador está disponível e com a página visível. O aviso não contém dados do convite. O cliente consulta a caixa autenticada ao conectar e ao receber o aviso, cobrindo também convites criados durante uma reconexão. Com a conexão ativa, consulta a caixa a cada 30 segundos como recuperação. Sem conexão, consulta a cada 5 segundos. Push continua disponível para o aplicativo em segundo plano.

O endereço da conexão identifica a conta pela sessão autenticada no Worker. Um Durable Object isolado por conta transmite o aviso às abas dessa conta. O endereço de publicação é interno e não é exposto pelo Worker. A indisponibilidade da conexão não impede a criação do convite.

As ações da competição continuam autoritativas no servidor. A recuperação usa recibos idempotentes e checkpoints, e os clientes recebem somente sua visão privada da sala. Mudanças de desempenho não podem antecipar resultados nem contornar essas garantias.

Marcar ou desmarcar pronto transmite somente a lista de prontos. A próxima sincronização completa e a reconexão continuam lendo o estado da sala. Ao montar as demais atualizações, o servidor descarta os dados privados do Álbum e de recuperação que nenhum jogador recebe antes de copiar a sala. Resultados de rodadas passadas seguem compactados e podem ser consultados em detalhes sob demanda.

Edições determinísticas aparecem no cliente pela mesma regra usada no servidor: escalação, formação, tática, plano, funções, alvos de características, evolução, projeto do clube e troca de posições no draft. As atualizações preservam somente os campos com ações pendentes e conciliam cada campo quando seus comandos terminam. O mesmo vale para dispensar reforço ou resultado de missão e para o próprio lado de uma negociação, sem esconder as alterações do outro jogador. Em rejeição ou ação descartada, o cliente busca novamente a sala. Na reconexão, mantém as edições pendentes até receber os recibos idempotentes.

Pacotes, sorteios, compras, venda, cura, missões e avanço da competição continuam sujeitos à resposta do servidor. Esses caminhos podem depender de saldo, disponibilidade, outro jogador ou aleatoriedade. A prévia local não decide a concessão de itens nem o resultado da partida.
