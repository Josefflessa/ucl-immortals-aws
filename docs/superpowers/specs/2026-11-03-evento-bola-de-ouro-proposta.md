# Proposta: eventos especiais com moeda e banner próprios

**Status:** estrutura conceitual alinhada; regra de ganho e janela de 3 semanas definidas nesta discussão; nome e preços abaixo são uma recomendação inicial para revisão. Nada foi implementado.

**Exemplo desta proposta:** evento Bola de Ouro, com Harry Kane Única em destaque.

## Ideia central: evento principal, atividades e eventos menores

Organizar o conteúdo em três peças, com nomes distintos:

1. **Evento principal:** uma campanha maior, com identidade, calendário e sistemas próprios. Pode adicionar moeda conquistável nas partidas, uma área da Loja e um banner especial.
2. **Atividades e missões:** objetivos que aparecem dentro da aba do evento principal. Podem acompanhar a campanha toda ou entrar e sair durante ela, com progresso e recompensas explicados nessa própria tela.
3. **Eventos menores (o que esta conversa chamou de “sub-eventos”):** os eventos temporários que o jogo já tem hoje, geralmente com janela, objetivos e uma recompensa. Eles continuam independentes; não precisam virar atividades da campanha maior nem compartilhar sua moeda, loja ou banner.

Na edição da Bola de Ouro, a aba principal reúne o recurso próprio do evento (nome em discussão; recomendação atual: **Prestígio da Gala**), a regra de ganho por gols ao concluir competições, a Loja da Gala, o Banner da Gala e suas atividades/missões. Harry Kane só pode ser obtido pelo Banner da Gala.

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

A tela inicial de Eventos separa o conteúdo em abas **Eventos principais** e **Eventos menores**. A primeira destaca as campanhas maiores; a segunda mantém os eventos temporários menores que existem hoje, independentes e com seus próprios prazos e recompensas.

Ao abrir um evento principal, o jogador entra na página da campanha, com abas próprias, por exemplo **Visão geral**, **Atividades**, **Loja** e **Banner**. Assim, moeda, missões, compras e sorteios daquela campanha ficam contextualizados no mesmo lugar. Eventos menores continuam com a apresentação mais simples que combina com seu escopo.

## Regra de ganho para a Bola de Ouro

### Prestígio por gols (nome provisório)

- Taxa de ganho definida para a proposta: **1 ponto do evento por gol do time do jogador**.
- A contagem soma os gols do time do jogador em todas as partidas da competição.
- Só contam competições disputadas no **Lendário ou acima** (atualmente, Imortal).
- O saldo é creditado **uma vez, quando a competição elegível termina**. A tela de encerramento pode mostrar: “18 gols na competição → 18 de Prestígio”.
- Competição incompleta ou abandonada não paga.
- A duração proposta para a campanha é **21 dias**. Ainda falta decidir se uma competição precisa começar ou terminar dentro da janela para pagar.
- O ganho usa o resultado da competição, não uma missão diária paralela. Desafios adicionais podem existir, mas não substituem essa fonte principal.

Essa regra conecta diretamente o recurso ao futebol jogado: marcar gols gera progresso e a conclusão fecha o pagamento. A economia abaixo considera **30 gols como cenário de referência e 60 como cenário alto por competição**. Sessenta é uma hipótese para calibrar, não um limite de gols nem um teto de recompensa.

### Calibração inicial para 21 dias — proposta, não aprovada

**Nome:** o usuário não gostou de “Ficha da Gala”. Minha recomendação é **Prestígio da Gala**; outras opções claras são **Mérito da Gala** ou **Pontos da Gala**. O número pode aparecer com o rótulo curto “Prestígio”.

Com 1 ponto por gol, o saldo acumulado ficaria assim:

| Competições concluídas por dia | Com 30 gols por competição | Com 60 gols por competição |
|---:|---:|---:|
| 1 | 630 | 1.260 |
| 2 | 1.260 | 2.520 |
| 3 | 1.890 | 3.780 |

Sugestão de preços para a Loja da Gala:

| Recompensa | Preço inicial sugerido | Competições a 60 gols | Competições a 30 gols |
|---|---:|---:|---:|
| Estilo de nome | 240 | 4 | 8 |
| Moldura de perfil | 600 | 10 | 20 |
| Fundo de perfil | 900 | 15 | 30 |
| Conjunto temático de molduras do Kane (uma compra; níveis 2–5) | 1.200 | 20 | 40 |

### Banner da Gala: custo pensando nas cópias para evoluir o Kane

- **Preço sugerido para discussão: 20 pontos por tentativa**, chance de **2% para o Kane** e Kane garantido até a **40ª tentativa sem uma cópia**. A garantia deve mirar o Kane, mesmo que o banner também tenha outras cartas. Esses números ainda não foram aprovados.
- O nível 5 do Álbum exige **10 cópias totais aplicadas**: a primeira para obter o Kane e mais nove repetidas. Assumindo que a chance individual seja 2% e a garantia reinicie depois de cada cópia, uma cópia custa em média cerca de **27,7 tentativas**; dez cópias, cerca de **277 tentativas / 5.540 pontos**. No pior caso da garantia, são 400 tentativas / **8.000 pontos**.
- O conjunto temático de molduras é **um único item da loja**, não quatro compras: sem comprá-lo, o Kane usa as molduras padrão do Álbum; ao comprá-lo, seus níveis 2–5 passam a usar as quatro molduras temáticas. O nível 1 continua com a moldura padrão. Esse cosmético não altera o nível nem substitui as cópias necessárias.

Exemplos de saldo em 21 dias e cópias médias esperadas, **gastando tudo no banner e sem comprar cosméticos**:

| Competições por dia | Gols por competição | Saldo | Tentativas a 20 | Cópias do Kane em média |
|---:|---:|---:|---:|---:|
| 1 | 30 | 630 | 31 | 0,62 |
| 1 | 60 | 1.260 | 63 | 1,91 |
| 2 | 60 | 2.520 | 126 | 4,21 |
| 3 | 60 | 3.780 | 189 | 6,46 |
| 5 | 60 | 6.300 | 315 | 11,01 |

As médias assumem sorteios independentes com garantia a cada 40 tentativas sem o Kane; não são uma promessa individual. O preço de 20 reduz o custo para um terço do antigo rascunho de 60 e dá três tentativas por competição de 60 gols. Ainda assim, nível 5 exige bastante atividade: por exemplo, cinco competições de 60 gols por dia durante o evento dão perto de 11 cópias em média, se todo o saldo for para o banner. Gastar pontos na loja reduz as tentativas; o conjunto inteiro da loja custa 2.940 pontos.

O conjunto inteiro da loja (2.940) mais a média estimada para obter dez cópias (5.540) dá aproximadamente **8.480 pontos**; pelo limite máximo da garantia, seriam **10.940**. Assim, mesmo um cenário alto de cinco competições com 60 gols por dia não cobre tudo com folga, e o jogador precisa escolher entre cosméticos e evolução do Kane. Os números finais ainda devem ser calibrados com dados reais de gols e conclusões.

### Crédito confiável e sem duplicação

O crédito deve usar o histórico de competições e ser aplicado só uma vez por jogador, evento e competição. Repetir a sincronização não pode gerar novos pontos.

Há um cuidado técnico a resolver antes de qualquer implementação: os relatórios online são gravados pelo servidor, enquanto o endpoint atual de histórico solo aceita do cliente o relatório da competição. Como o recurso pode ser gasto, a quantidade de gols precisa ser validada ou calculada a partir de dados confiáveis também no solo; não se deve conceder saldo de valor com base apenas num número enviado pelo cliente.

## Moeda e ciclo de vida

O **Prestígio da Gala** (nome provisório) fica separado das moedas normais da conta e só serve para conteúdo da campanha. Não há conversão em moedas comuns nem compra direta desse recurso com dinheiro na proposta atual.

Para eventos diferentes, a moeda e o saldo devem ser isolados por evento ou série, para que os pontos de uma campanha não comprem itens de outra. Se a Bola de Ouro voltar, a recomendação é manter a mesma série de pontos entre edições, desde que a loja futura realmente volte a aceitá-los. Essa recorrência ainda precisa ser decidida; sem ela, guardar saldo indefinidamente pode deixar o recurso sem utilidade.

A janela de ganho e a janela de gasto podem ser separadas. Uma possibilidade é encerrar os sorteios junto com o evento e manter a loja direta por um curto período de encerramento. Depois, o saldo permanece guardado para a próxima edição da mesma série. As datas do calendário e a duração extra da loja ainda não estão definidas.

## Loja da Gala

A loja reúne recompensas compradas diretamente com o recurso do evento, como cosméticos temáticos, itens do Álbum ou outros conteúdos definidos para a edição. O saldo e o custo ficam visíveis antes de cada compra.

**Harry Kane Única não aparece como compra direta, prêmio de trilha, missão ou recompensa alternativa.** O Banner da Gala é o caminho de aquisição dele. A loja pode ter outras recompensas diretas, mas não uma rota que contorne o banner para o Kane.

## Banner da Gala

- É um banner configurado para a edição do evento e pago com a moeda correspondente.
- Harry Kane Única é o destaque exclusivo do evento e só pode sair desse banner.
- O banner pode conter outras cartas e raridades; a exclusividade significa que o Kane não é adquirido por outra rota.
- A interface deve mostrar as chances, o contador de garantia e como cópias repetidas são tratadas.
- A proposta atual é 20 pontos por tentativa, chance de 2% para o Kane e garantia dele em até 40 tentativas desde a cópia anterior; preço, chance e garantia continuam em discussão.
- Se o jogador já tiver o Kane, uma repetida precisa ter um destino útil e explicado antes do evento abrir — por exemplo, compensação definida para aquela edição. O tipo de compensação ainda está em aberto.

## Experiência do jogador

1. Na tela Eventos, escolhe entre **Eventos principais** e **Eventos menores**.
2. Ao abrir uma campanha principal, vê sua visão geral, atividades, moeda e prazo.
3. Ao concluir uma competição elegível no Lendário ou acima, vê os gols contabilizados, os pontos recebidos e o novo saldo.
4. Na aba **Loja** da campanha, escolhe recompensas diretas; na aba **Banner**, consulta destaque, chances, garantia e repetidas antes de gastar.
5. Eventos menores continuam na aba própria da tela Eventos, com objetivos e recompensas proporcionais ao seu escopo.
6. No encerramento, o jogo informa o que fecha e o destino do saldo guardado.

## Identidade do evento

A arte do Kane já criada serve de referência para esta edição: azul-marinho, ouro envelhecido, luz de cerimônia e pinceladas em vermelho e branco ligadas à Inglaterra. A Bola de Ouro é o motivo visual central. Evitar símbolos da Champions League, incluindo a bola estrelada, e evitar copiar a identidade de outro jogo.

Eventos futuros mantêm a estrutura de navegação, mas podem ter linguagem visual e moeda próprias. A consistência vem da organização e da clareza do fluxo, não de reutilizar o tema da Gala em todos eles.

## Assets necessários para a campanha

O conjunto da Bola de Ouro fica focado na campanha e nos cosméticos da loja:

- **Arte principal da Gala:** imagem horizontal para a entrada/card da campanha, para o atalho **Eventos** na tela inicial e para o topo da página. Pode fornecer recortes para Visão geral e Banner, evitando duas ilustrações quase iguais. A carta atual do Kane entra como destaque no banner. A prévia larga já existe; um ícone isolado da campanha ainda não foi criado.
- **Ícone do recurso da Gala:** medalhão dourado com relevo de bola e louros, legível em tamanho pequeno, sem placa quadrada externa; o conceito já tem uma prévia.
- **Moldura de avatar:** prévia gerada de aro circular transparente, com metal dourado, azul-noite e detalhes discretos em vermelho e marfim. Precisa encaixar fora do retrato, sem cobrir o rosto; aguarda aprovação.
- **Fundo de perfil:** prévia horizontal de estádio e Bola de Ouro, sem Harry Kane, com o centro mais vazio e detalhes concentrados nas laterais. Deve permanecer legível no recorte 3:2; aguarda aprovação.
- **Moldura da carta do Kane:** contorno ornamental que segue a silhueta de escudo da carta, preservando o jogador e a arte interna. É exclusiva dessa Única e só pode ser aplicada quando a conta possui o Kane. O nível 1 usa a moldura padrão do jogo; as quatro artes apresentadas pelo usuário correspondem aos níveis 2–5, com o nível 5 como ápice. O conjunto é um único item da Loja.
- **Estilo de nome de perfil:** não é um bitmap; é uma combinação de família tipográfica, cor e acabamento do texto. A amostra conceitual já mostra “HARRY KANE” em serifada dourada; a família tipográfica real ainda não foi escolhida e precisa ser diferente do estilo Lendário existente.

A carta Única e a arte de fundo do Harry Kane já existem e devem ser reaproveitadas. O Banner 3 sazonal fica fora deste conjunto; esta campanha usa o banner que pertence à própria página da Bola de Ouro. **Não são necessários ícones para cada atividade ou missão.** A comparação visual apresenta cinco posições lado a lado: nível 1 com a moldura padrão do jogo e níveis 2–5 com quatro arquivos temáticos próprios. Cada arquivo temático contém somente o ornamento externo, com interior e exterior transparentes; a carta é aplicada atrás da moldura depois. Nenhum desses assets foi integrado ao jogo.

## Decisões que continuam abertas

- Nome final do recurso e aprovação ou ajuste dos preços iniciais da loja e do banner.
- Aprovação da moldura de avatar, do fundo de perfil sem Kane e da direção do estilo de nome; selecionar a família tipográfica real antes de integrar.
- Quais modos (solo, online ou ambos) contam e se a competição precisa começar ou terminar dentro da janela de 21 dias.
- Se atividades/missões dão pontos adicionais ou usam recompensas próprias; os preços acima assumem que não há pontos extras de missões.
- Se competições repetíveis podem gerar pontos sem limite ou se precisa haver uma regra contra farm.
- Se a Bola de Ouro será uma série recorrente e se o saldo permanece válido entre edições.
- Aprovação ou ajuste do preço de 20 pontos, chance de 2% e garantia-alvo do Kane em 40 tentativas, usando dados reais de gols e conclusões.
- Como tratar cópias repetidas do Kane.
- Até quando a loja fica disponível depois que o banner encerra.
- Qual será o catálogo e a janela de cada rotação sazonal do Banner 3.
- Como adaptar a arte principal ao atalho **Eventos** da tela inicial (`HomeDashboard` e `HomeMobile`), que hoje usa `CalendarDays`; a proposta é mostrar a arte da campanha principal enquanto ela estiver ativa e manter o calendário como fallback fora desse período.

Essas decisões podem ser discutidas separadamente. Por enquanto, a proposta fixa apenas a direção: **um evento principal reutilizável, atividades e missões dentro da aba dele, eventos menores atuais preservados como independentes, moeda conquistada na competição por gols e creditada ao concluir a competição, e Harry Kane obtido exclusivamente pelo banner do evento**.

## Notas para uma futura implementação

Este trecho é planejamento, não autorização para implementar:

- O evento principal deve ser configurável para reutilização e relacionar atividades, moeda, loja e banner sem regras específicas da Gala espalhadas pelo Banner 3. Os eventos menores existentes continuam sendo entidades independentes, salvo vínculo explícito.
- A concessão de pontos precisa ser autoritativa e idempotente para os modos elegíveis.
- A conta solo precisa validar ou calcular no servidor os gols usados no pagamento.
- Compras e sorteios precisam debitar o recurso do evento no servidor, com proteção contra saldo insuficiente e repetição de chamadas.
- Qualquer mudança aprovada deve atualizar catálogo, UI, persistência, testes e documentação do domínio. A migração do contador de pity para um identificador de banner pode fazer parte do trabalho se continuar necessária após revisar o código.
