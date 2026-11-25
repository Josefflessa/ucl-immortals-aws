# Eventos principais e mini-eventos

## Estrutura

`shared/game/mainEvents.ts` é o catálogo de conteúdo dos eventos principais: calendário, moeda, regra de ganho, banner e itens da loja. A página `EventsPage` separa **Evento principal** e **Mini-eventos**. Os `GameEvent` existentes continuam independentes como mini-eventos, com suas janelas, objetivos e recompensas atuais. Cada campanha usa as abas Visão geral, Loja e Banner; Visão geral reúne progresso, regras de ganho e elegibilidade. As rotas recebem o `eventId` para manter carteira e pity isolados.

## Apresentação

- A aba e o card inicial usam o rótulo singular **Evento principal**; o card inclui o nome da campanha, a arte temática e a quantidade de mini-eventos ativos. No atalho compacto da tela inicial, posicione o assunto da arte mais à direita e um pouco abaixo, mantendo o texto à esquerda legível sobre o degradê. Sem campanha principal, ele mantém o calendário e o resumo dos mini-eventos.
- O card inicial usa a arte horizontal (`homeCardImage`). O painel principal da campanha dá espaço à composição e deixa a arte visível atrás do conteúdo, com degradê suficiente para manter o texto legível. Mostre título, resumo e saldo em destaque, sem selo de status nem o rótulo repetido “Evento principal”; no saldo, use “Seu Prestígio” e o número, sem repetir o nome da moeda ao lado. Mostre o período centralizado acima do painel, sem horários/fuso, com dias restantes quando a campanha estiver ativa. Não repita a arte vertical alta em cada aba.
- A aba de Mini-eventos não precisa de texto explicativo geral; o contador na navegação e os estados de cada evento dão o contexto.
- Visão geral reúne elegibilidade, progresso e conversão da atividade em Prestígio, sem o rótulo “Regras da campanha” nem botões repetidos para Loja e Banner. Alinhe os dois lados da conversão. Na Loja da Bola de Ouro, use nome, prévia, preço e ação; omita descrições repetidas dos cosméticos. Prévia de nome e moldura de perfil em escala de destaque; capa mantém a proporção do asset. Mostre o saldo uma vez no cabeçalho.
- As três abas internas usam navegação textual simples. Evite ícones pequenos junto aos rótulos, descrições truncadas e saldos repetidos.
- O banner principal reutiliza a composição completa dos banners 2/3: `BannerHero`, `BannerPityMeter`, filtros por raridade, cartas em destaque e chances. Adapte a moeda e o sorteio. As cartas em destaque são as que podem sair: Lendária e Imortal são sorteadas só entre as quatro do dia (decisão do usuário de 2026-11-06, que substituiu a regra anterior de rotação só de vitrine). O alternador Hoje / Amanhã é o mesmo dos banners 1 e 2. Para sorteios em lote, reutilize o controle de quantidade e a revelação múltipla da Loja; cobrar, registrar as cartas e avançar pity na mesma operação idempotente.

A primeira edição é a Bola de Ouro. O banner sazonal (Banner 3) continua reservado a campanhas sazonais compactas, como Halloween, Páscoa e Natal; o banner da Bola de Ouro existe dentro da própria campanha.

## Mini-evento Noites de Neon

- Janela: 18 de novembro de 2026 às 00:00 até 25 de novembro às 00:00, horário de Brasília, com limite final exclusivo.
- Objetivo: ser campeão em 20 competições no Imortal. Cada competição concluída como campeã durante a janela vale uma vez; vitórias individuais, eliminações, parciais e interrupções não completam o objetivo.
- Recompensas: moldura, capa de perfil, estilo de nome e Carta Única do Messi no Inter Miami, concedidos juntos.
- Correção de 18 de novembro: a primeira configuração somava 20 vitórias individuais, apesar de o objetivo aprovado ser 20 competições vencidas. A sincronização recalcula o progresso e remove as recompensas do mini-evento de quem não cumprir o objetivo correto.
- O modo solo salva o resultado enviado pelo cliente, como o restante do histórico solo; o servidor não reexecuta a simulação para validar quem venceu.

## Mini-evento O Grande Dinamarquês (Schmeichel Valhalla)

Pedido do usuário em 2026-11-22: fazer o mini-evento da Única do Schmeichel, no mesmo estilo dos outros mini-eventos com Única de prêmio (Ídolos do Brasileirão). **Mini-evento não tem banner**: é só um `GameEvent` com `rewardCardId`, sem loja nem moeda.

- Id `schmeichel-valhalla-2026`, em [shared/game/events.ts](../../../shared/game/events.ts). Janela: 23 de novembro às 00:00 até 30 de novembro às 00:00, horário de Brasília, limite final exclusivo (uma semana, fora do calendário regular de quarta e domingo, como Noites de Neon).
- Recompensa: só a Única `schmeichel_valhalla_unico` (Única de evento), entregue ao Pacote Único. Sem moldura, capa nem estilo de nome.
- Metas (definidas pelo usuário em 2026-11-22): ser campeão 6 vezes no Imortal com o escudo do Manchester United, e ser campeão 2 vezes no Imortal com o escudo do Manchester United sofrendo no máximo 6 gols em cada competição. Os mesmos títulos podem contar nas duas metas.
- Nenhum código do servidor é específico: `syncEventRewards` concede por `rewardCardId` e a Única aparece no Álbum com origem "Mini-evento".

## Bola de Ouro 2026

- Janela: 4 de novembro de 2026 às 16:10:58 até 28 de novembro às 12:00:00, horário de Brasília (23 dias e 19 horas; intervalo final exclusivo). A abertura foi antecipada para o momento em que o usuário pediu para iniciar a campanha, e o fim foi adiado de 25/11 às 16:10:58 para 28/11 às 12:00:00 em 2026-11-21 a pedido do usuário (sete dias a partir desse dia).
- Moeda: **Prestígio da Bola de Ouro**, com medalhão dourado e azul-noite.
- Ganho: 1 Prestígio por gol do time em competições **solo ou online** completas no Lendário ou Imortal. Partidas parciais, abandonadas e abaixo do Lendário não pagam. Nesta edição de teste, o servidor também aceita o total de gols do histórico solo salvo pela conta.
- O Prestígio fica na carteira da campanha e aparece na página do evento, na Loja e no Banner; não é um item do Inventário genérico da conta.
- A competição precisa ser concluída entre o início e o fim exclusivo da janela. Competições elegíveis repetíveis pagam seus gols; não há teto por jogador nesta edição.
- Atividades: a tela mostra gols e competições convertidos em Prestígio; não há missões extras nem ícones de atividade nesta edição.
- Loja, cada item uma vez: estilo de nome Bodoni Moda Bold (240), moldura de perfil (600), capa de perfil (900) e conjunto de molduras temáticas do Kane (1.200). O conjunto da carta libera os níveis ★2–★5 quando a conta tem o Kane; ★1 permanece com a moldura padrão. Sem a compra, todos os níveis do Kane usam molduras padrão.
- Amuletos na Loja (repetíveis, vão para o Inventário, nunca aparecem como "Obtido"): Cofre em Dobro (50 Prestígios) e Titularidade em Dobro (100). Não são exclusivos do Kane: toda loja de evento principal pode vendê-los. Ver [amuletos-de-competicao.md](amuletos-de-competicao.md). O contador "Recompensas" da Visão geral não conta os amuletos.
- Banner: 20 Prestígios por tentativa; 2% para Kane, com garantia até a 40ª tentativa sem ele. Outras cartas usam probabilidades de 34% Bronze, 30% Prata, 20% Ouro, 10% Lendária e 4% Imortal. Kane só pode ser obtido neste banner; repetidas vão para o Álbum.
- Nas cartas em destaque, as seleções Lendária e Imortal avançam em grupos de quatro à meia-noite de Brasília; Harry Kane continua fixo na faixa Única. **O sorteio usa só as quatro cartas do dia em cada uma dessas raridades**; Bronze, Prata e Ouro continuam saindo de todo o catálogo da raridade. A regra mora em `shared/game/mainEvents.ts` (`mainEventDailyCards`, `mainEventRotations`) e o servidor é a fonte: `GET /api/account/main-event` e as respostas de sorteio trazem `banner.rotation` com o dia de hoje e o de amanhã, e o painel só desenha o que recebe. A janela é a ordem por geral decrescente (desempate por nome), quatro por dia, dando a volta no fim da lista, contada pelo calendário de Brasília a partir do dia de abertura. No último dia não há "Amanhã". À meia-noite o painel recarrega o estado e volta para "Hoje". Revisão visual: `#evento-banner` no dev server (resposta simulada com a mesma regra).
- Encerramento: carteira, compras e banner param de operar às 12:00:00 de 28/11. O saldo restante continua registrado e visível, sem conversão, transferência ou poder de compra nesta edição.
- Dez cópias totais são necessárias para chegar ao nível ★5. O pior caso da garantia é 400 tentativas/8.000 Prestígios. A média é cerca de 277 tentativas/5.540 Prestígios para dez cópias, sem comprar itens da loja.

Os preços deixam uma escolha longa durante as três semanas. Com 60 gols por competição, são 20 competições para o conjunto de molduras; os quatro cosméticos juntos custam 2.940 (49 competições). O banner custa 800 no pior caso para uma cópia garantida e até 8.000 no pior caso para dez. Sessenta gols é cenário de cálculo, não limite de recompensa.

### Integridade de saldo

O usuário aprovou, em 2026-11-04, aceitar relatórios solo enviados pela conta nesta edição de teste. Portanto, gols solo são autodeclarados pelo cliente; outros eventos com moeda gastável ainda exigem fonte autoritativa ou validação de servidor. A carteira e o livro-razão D1 são identificados pelo evento. Chaves por competição e por requisição protegem crédito, compra e sorteio contra repetição; os sorteios e pagamentos usam bloqueio por carteira.

## Cosméticos e arte

- A carta Única do Kane sai do catálogo geral e permanece no catálogo de banner exclusivo, sem alterar cópias já salvas nas contas.
- A capa de perfil não mostra Kane; mantém o centro escuro e livre, estádio e detalhes dourados/vermelhos nas laterais. O troféu usa a esfera de futebol sobre base irregular de pirita, como o objeto oficial.
- O medalhão do Prestígio é um objeto isolado, sem tile quadrado; o aro circular do perfil tem abertura transparente; as molduras da carta são imagens WebP com transparência, separadas do conteúdo da carta.
- Visual da carta: o item comprado só troca os contornos externos dos níveis ★2–★5. Ele aparece em camada superior; o card art, retrato, texto e stats ficam por baixo.
- No mural de um perfil público, a moldura temática do Kane segue o conjunto que o dono do perfil possui, não o inventário de quem está vendo. A API só inclui esse estado quando a carta do Kane está no mural em ★2 ou acima.

## Push

O cron de 15 minutos anuncia o início de mini-eventos e de eventos principais, além do começo do bônus semanal de moedas. A tabela `push_dispatches` evita enviar novamente a mesma notificação por execução repetida.

## Arquivos de implementação

`shared/game/mainEvents.ts`, `server/main-events.ts`, `server/account-api.ts`, `server/competition-persistence.ts`, `server/scheduled-push.ts`, `client/src/pages/EventsPage.tsx`, `client/src/components/events/MainEventPanel.tsx`, `client/src/components/home/HomeDashboard.tsx` e `HomeMobile.tsx`. Persistência: migração `0047_main_event_gala.sql`.

## Borda do card na Home

O card de Mini-eventos tem uma borda fixa: cantos ornamentais finos (`client/public/events/frame-mini.webp`, folha 4x2). O card do evento principal tem moldura própria, bem mais rica, para não parecer a mesma: cantos grandes com louro e esfera (`frame-<evento>.webp`), filete contínuo ladrilhado (`<evento>-edge-h/v.webp`) e medalhão pendurado no topo (`<evento>-medal.webp`). Fica em `EVENT_FRAME` (`HomeMobile.tsx`, junto de `EVENT_ART_FOCUS`). **Todo evento principal novo precisa da sua moldura** (decisão do usuário, 2026-11-21: cada um tem a sua, nenhum repete a de outro nem a do Mini-eventos). Sem entrada em `EVENT_FRAME` o card cai só no filete da placa, o que vale como lacuna a corrigir, não como padrão. Evento principal novo: gerar o kit em uma folha (canto reto, canto chanfrado, medalhão, filete, em magenta), cortar e registrar o id. Celular e PC usam o mesmo `EventRow`.
