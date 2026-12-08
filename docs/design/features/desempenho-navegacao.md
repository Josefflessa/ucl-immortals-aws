# Desempenho da navegação

O objetivo é manter a troca entre as abas responsiva no celular sem alterar os dados ou interromper a interação. A mesma implementação também atende ao PC. A verificação final de quadros depende de um aparelho físico com uma coleção representativa.

## Preparação e ciclo de vida

- A Home prepara Álbum, Social, Loja e Rankings por conta, um de cada vez em momentos ociosos separados. Isso evita acumular as quatro montagens no mesmo quadro quando o navegador demora a ficar ocioso. A preparação é cancelada ao sair da Home e aguarda a janela voltar a ficar visível. Ela tem prioridade baixa para que novas interações possam interromper a renderização.
- Depois de preparadas ou abertas, as telas são mantidas para evitar nova montagem na próxima visita. A preparação não garante que a primeira abertura imediata chegue depois dela. Ao trocar de conta ou sair da área da conta para jogar, as telas são descartadas para liberar recursos.
- O conteúdo oculto não pode interferir no foco, na rolagem ou em diálogos. Convites e conversas do Social só são processados quando a tela está ativa. A consulta de amigos e a atualização do Álbum obedecem aos caches e à ativação da tela.
- Telas que continuem montadas precisam interromper efeitos que só fazem sentido em primeiro plano. Portais, diálogos, acesso ao histórico do navegador e assinaturas exigem atenção, porque não ficam protegidos apenas por ocultar o contêiner.
- As abas do segundo plano ficam inertes. O Mercado pausa o vídeo e a digitação do vendedor e fecha a loja aberta ao sair da aba. A abertura com conta baixa os vídeos e as músicas dos três vendedores e guarda os arquivos compactados na sessão, sem iniciar a reprodução. Após entrar como visitante, o download começa no login. O limite geral da abertura continua valendo em conexões lentas. O Ranking atualiza dados somente quando visível. Telas fora da navegação principal continuam com seu ciclo próprio.
- No celular, a aba de destino desliza 28 px em 220 ms, com opacidade de 35% a 100%. O Início se move por posição para preservar a arte fixa, e seu cabeçalho acompanha por transformação. As outras abas movem o conteúdo por transformação. A barra anima a largura da aba e a altura do ícone. Toques rápidos cancelam o movimento anterior, inclusive no cabeçalho, sem medir a geometria dele. PC, Guia e movimento reduzido não animam a troca.
- O recálculo das larguras animadas fica isolado na barra. No Início, medições de altura e do leque reaproveitam o último ajuste enquanto as dimensões não mudam. O leque não é renderizado de novo só porque a Home atualizou outros dados. Os botões recebem as ações do menu, evitando que mudanças de fase atualizem a Home oculta só por causa do contexto do jogo.
- Ao sair da cena de um vendedor, o vídeo pausa e retoma no mesmo elemento, com a fonte preservada até sair da cena. Pedidos repetidos da mesma faixa são ignorados e faixas que deixaram de ser pedidas não passam pela cópia e normalização do áudio.
- Na volta ao Início, a altura guardada evita uma leitura síncrona do layout. O observador verifica a medida antes da pintura. As células do Álbum reaproveitam a renderização quando seus dados não mudam. O desenho da carta só recebe o nível do Álbum quando ele realmente afeta a carta exibida.

## Como verificar

Compare entrada inicial e visitas seguintes nas cinco abas, inclusive alternância rápida, navegação por swipe, links de convite, filtros e diálogos. Confira também mudança de conta e as telas do PC. Use uma conta local descartável e uma coleção grande representativa, sem tocar na conta do jogador.

Meça em build de produção no celular, registrando tempo de resposta, quadros longos e memória antes e depois. O Profiler em desenvolvimento ajuda a localizar custo de React, mas seus números não representam FPS de produção. Inspecione requisições e os efeitos de telas escondidas. Não considere 60 fps comprovados sem uma medição em aparelho físico.

Não há alteração das consultas D1 nesta otimização. O Social continua usando o cache e a atualização de amigos existentes. O Álbum mantém a leitura incremental já documentada em [album.md](album.md). A Loja atualiza o álbum apenas quando ativo. O Ranking mantém as consultas que já fazia ao entrar e não consulta em segundo plano.
