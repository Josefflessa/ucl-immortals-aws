# Especificação: eventos especiais com moeda e banner próprios

**Status:** implementada em 2026-11-04. As decisões da seção inicial desta proposta foram fechadas para a primeira edição; o comportamento atual está em [eventos-principais.md](../../design/features/eventos-principais.md). A configuração compartilhada é a fonte para janela, moeda, lojas e banner.

**Primeira edição:** evento Bola de Ouro, com Harry Kane Única em destaque. As anotações abaixo foram escritas durante a discussão; se divergirem da documentação da feature, prevalece a implementação documentada em `docs/design/features/eventos-principais.md`.

## Ideia central: evento principal, atividades e eventos menores

Organizar o conteúdo em três peças, com nomes distintos:

1. **Evento principal:** uma campanha maior, com identidade, calendário e sistemas próprios. Pode adicionar moeda conquistável nas partidas, uma área da Loja e um banner especial.
2. **Atividades e missões:** objetivos que aparecem dentro da aba do evento principal. Podem acompanhar a campanha toda ou entrar e sair durante ela, com progresso e recompensas explicados nessa própria tela.
3. **Eventos menores (o que esta conversa chamou de “sub-eventos”):** os eventos temporários que o jogo já tem hoje, geralmente com janela, objetivos e uma recompensa. Eles continuam independentes; não precisam virar atividades da campanha maior nem compartilhar sua moeda, loja ou banner.

Na edição da Bola de Ouro, a aba principal reúne o recurso **Prestígio da Bola de Ouro**, a regra de ganho por gols ao concluir competições, a Loja e o Banner da Bola de Ouro. Harry Kane só pode ser obtido pelo Banner da Bola de Ouro.

O mesmo formato pode servir a outras campanhas grandes e sazonais, cada uma com seus sistemas e identidade. “Sazonal” descreve o tema e o calendário; não precisa ser um tipo técnico separado.

Essa divisão combina com o sistema atual: GameEvent representa os eventos menores existentes, com janela, objetivos e recompensa. A campanha guarda-chuva é uma camada maior. Uma tela de Eventos pode destacar a campanha principal e continuar apresentando os eventos menores em uma área própria.

## Como o formato genérico se organiza

O evento principal define:

- identidade, calendário e apresentação da campanha;
- moeda e regra para conquistá-la, incluindo quais competições contam;
- área da Loja, ofertas e limites de compra;
- banner, custo por tentativa, catálogo, chances e garantia;
- atividades e missões exibidas dentro da campanha, com seus requisitos e recompensas;
- o destino do saldo, da loja e do banner no encerramento.

As atividades e missões internas usam a identidade e o saldo da campanha, mas não precisam virar eventos temporários independentes. Eventos menores do tipo atual mantêm seus próprios prazos, objetivos e recompensas e podem acontecer ao mesmo tempo, sem vínculo obrigatório com o evento principal.

A estrutura de campanha é reutilizável, enquanto tema, moeda, regra de ganho e conteúdo continuam próprios de cada evento. Tema e escala são dimensões diferentes: um evento sazonal pode ser pequeno e usar o Banner 3, enquanto uma campanha maior tem seus próprios sistemas e navegação.

### Separação dos banners

- Banner 1 continua diário e Banner 2 continua especial rotativo, conforme suas funções atuais.
- **Banner 3 passa a ser o banner sazonal**, reservado a ofertas sazonais como Halloween, Páscoa e Natal.
- O banner de um evento principal, como o da Bola de Ouro, fica dentro da página desse evento. Ele usa a moeda e o catálogo próprios da campanha e não ocupa o espaço do Banner 3.
- Se uma comemoração sazonal crescer e virar um evento principal, o banner principal fica dentro da página da campanha. O Banner 3 continua reservado à oferta sazonal independente; não se duplica a mesma oferta nos dois lugares.

### Organização da área Eventos

A tela inicial de Eventos separa o conteúdo em abas **Evento principal** e **Mini-eventos**. A primeira destaca a campanha maior (uma por vez); a segunda mantém os eventos temporários menores que existem hoje, independentes e com seus próprios prazos e recompensas.

A página da campanha tem as abas **Visão geral**, **Loja** e **Banner**. A Visão geral reúne progresso e regras de ganho; não há aba de Atividades nesta edição. Assim, moeda, compras e sorteios daquela campanha ficam no mesmo lugar. Eventos menores continuam com a apresentação mais simples que combina com seu escopo.

## Regras implementadas para a Bola de Ouro

- A campanha vai de 4/11/2026 às 16:10:58 a 25/11/2026 às 16:10:58 no horário de Brasília (21 dias, fim exclusivo). A abertura foi antecipada a pedido do usuário, preservando as três semanas de duração.
- Regra aprovada em 2026-11-04: 1 Prestígio por gol do time em competições **solo ou online** completas no Lendário ou Imortal. Competições incompletas, parciais e abaixo do Lendário não pagam. A conclusão precisa cair dentro da janela. Por ser um evento de teste, o usuário autorizou aceitar o total de gols do histórico solo enviado pela conta.
- A carteira e o ledger são separados por ID de evento. Chaves únicas por competição e por ação tornam sincronizações, compras e sorteios idempotentes.
- As cartas exibidas nas faixas Lendária e Imortal rotacionam à meia-noite de Brasília; Harry Kane permanece fixo na faixa Única. **Atualizado em 2026-11-06 por decisão do usuário:** a rotação define também o que é sorteado, e Lendária e Imortal saem só das quatro cartas do dia, como nos banners 1 e 2. Detalhes em `docs/design/features/eventos-principais.md`.
- O Prestígio compra itens apenas na Loja ou no Banner da Bola de Ouro; não converte para moedas normais. Ao encerrar, loja e banner são desativados e o saldo restante continua registrado/visível, sem poder de compra ou transferência nesta edição.

### Economia

Sessenta gols é o cenário alto de uma competição, não um teto nem a expectativa para todo jogador. A taxa de 1 ponto por gol acumula assim em 21 dias:

| Competições completas por dia | 30 gols por competição | 60 gols por competição |
|---:|---:|---:|
| 1 | 630 | 1.260 |
| 2 | 1.260 | 2.520 |
| 3 | 1.890 | 3.780 |

| Item da loja | Preço | Competições a 60 gols | Competições a 30 gols |
|---|---:|---:|---:|
| Estilo de nome Bodoni | 240 | 4 | 8 |
| Moldura de perfil | 600 | 10 | 20 |
| Fundo de perfil | 900 | 15 | 30 |
| Conjunto das molduras do Kane ★2–★5 | 1.200 | 20 | 40 |

O conjunto de molduras do Kane é uma compra só; sem ele, todos os níveis usam a moldura padrão, e ★1 permanece padrão. Os quatro cosméticos custam 2.940 no total (49 competições de 60 gols ou 98 de 30).

O banner custa **20 Prestígios**, tem **2%** de chance para Kane e garante o destaque até a **40ª tentativa sem ele**. As outras raridades têm 34% Bronze, 30% Prata, 20% Ouro, 10% Lendária e 4% Imortal. Kane só é obtido neste banner; cópias repetidas entram no Álbum. Chegar a ★5 exige dez cópias totais: estimativa média de 277 tentativas/5.540 Prestígios, limite de 400/8.000. Loja completa mais dez cópias custa ~8.480 na média; pelo limite da garantia, 10.940.

### Crédito e acessibilidade

O histórico solo é enviado pelo cliente e não tem validação autoritativa; nesta edição de teste, o usuário autorizou usar esse histórico para gerar Prestígio. A Visão geral mostra gols e competições creditados; as ações da loja e do banner são validadas e debitadas no servidor. A interface informa o prazo, os preços, as chances e o contador de garantia antes de gastar.

### Tela Eventos

A tela separa **Evento principal** (uma campanha por vez) dos `GameEvent`s atuais, apresentados como **Mini-eventos** com prazos e recompensas próprios. A página da campanha principal reúne Visão geral, Loja e Banner. Banner 3 continua reservado aos banners sazonais compactos; a campanha principal tem seu próprio banner dentro da página.

## Identidade do evento

A arte do Kane já criada serve de referência para esta edição: azul-marinho, ouro envelhecido, luz de cerimônia e pinceladas em vermelho e branco ligadas à Inglaterra. A Bola de Ouro é o motivo visual central. Evitar símbolos da Champions League, incluindo a bola estrelada, e evitar copiar a identidade de outro jogo.

Eventos futuros mantêm a estrutura de navegação, mas podem ter linguagem visual e moeda próprias. A consistência vem da organização e da clareza do fluxo, não de reutilizar o tema da Bola de Ouro em todos eles.

## Assets necessários para a campanha

O conjunto da Bola de Ouro fica focado na campanha e nos cosméticos da loja:

- **Arte principal da Bola de Ouro:** a página usa a arte de fundo do Kane já existente; o atalho Eventos usa o medalhão do Prestígio enquanto a campanha está ativa.
- **Ícone do Prestígio:** medalhão dourado e azul-noite com bola em relevo e louros, sem placa quadrada, em `client/public/events/gala-prestigio.webp`.
- **Moldura de avatar:** aro circular transparente dourado e azul-noite, em `client/public/frames/gala-avatar-frame.webp`.
- **Fundo de perfil:** estádio noturno sem Harry Kane, centro aberto e detalhes dourados/vermelhos nas laterais, em `client/public/profile-covers/gala-2026.webp`. O troféu à direita foi corrigido para a esfera dourada sobre uma base irregular de pirita.
- **Moldura da carta do Kane:** quatro imagens transparentes nos níveis 2–5 em `client/public/cards/kane-gala/`. O nível 1 é padrão; o conjunto é um único item e só é aplicado quando comprado.
- **Estilo de nome de perfil:** **Bodoni Moda Bold**, dourado em relevo e contorno azul-noite, integrado como `gala-bodoni`.

A carta Única e a arte de fundo do Harry Kane foram mantidas. O Banner 3 sazonal fica fora desta campanha; o banner da Bola de Ouro pertence à página do evento. **Não são necessários ícones para cada atividade ou missão.** As quatro molduras recebidas são imagens transparentes independentes, sem incorporar o jogador ou o interior da carta.

## Decisões para edições futuras

- Ainda não existe política de recorrência nem de transferência de Prestígio para uma futura Bola de Ouro; a carteira da edição atual é isolada por ID.
- Competições elegíveis repetíveis creditam seus gols sem teto por jogador durante a janela; monitorar dados reais antes de adicionar regras anti-farm.
- A exceção desta edição permite histórico solo autodeclarado só na Bola de Ouro 2026. Eventos futuros com moeda gastável continuam exigindo fonte autoritativa no servidor ou validação explícita do usuário para um evento de teste.
- A rotação sazonal do Banner 3 continua sendo independente do formato de campanha principal.

## Notas de implementação

O fluxo foi implementado; estas notas registram onde concentrar mudanças em edições futuras:

- `shared/game/mainEvents.ts` configura janela, regra de atividade, moeda, chances, garantia e loja; as rotas da conta recebem o `eventId` para manter saldos e pity separados.
- `server/main-events.ts` deriva créditos do histórico online e, pela exceção aprovada, do histórico solo salvo da Bola de Ouro; crédito, compras e sorteios usam chaves idempotentes.
- Uma campanha futura precisa declarar conteúdo e assets próprios; um tipo novo de cosmético também precisa de persistência, validação de posse e aplicação visual.
- Atualize catálogo, UI, persistência, testes e documentação ao alterar regras. Mantenha as migrações já aplicadas intactas.
