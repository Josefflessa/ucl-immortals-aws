# Proposta: eventos especiais com moeda e banner próprios

**Status:** direção conceitual alinhada; conteúdo e economia ainda estão em discussão. Nada foi implementado.

**Exemplo desta proposta:** evento Bola de Ouro, com Harry Kane Única em destaque.

## Ideia central: evento principal, atividades e eventos menores

Organizar o conteúdo em três peças, com nomes distintos:

1. **Evento principal:** uma campanha maior, com identidade, calendário e sistemas próprios. Pode adicionar moeda conquistável nas partidas, uma área da Loja e um banner especial.
2. **Atividades e missões:** objetivos que aparecem dentro da aba do evento principal. Podem acompanhar a campanha toda ou entrar e sair durante ela, com progresso e recompensas explicados nessa própria tela.
3. **Eventos menores (o que esta conversa chamou de “sub-eventos”):** os eventos temporários que o jogo já tem hoje, geralmente com janela, objetivos e uma recompensa. Eles continuam independentes; não precisam virar atividades da campanha maior nem compartilhar sua moeda, loja ou banner.

Na edição da Bola de Ouro, a aba principal reúne as **Fichas da Gala**, a regra que paga por gols ao concluir competições, a Loja da Gala, o Banner da Gala e suas atividades/missões. Harry Kane só pode ser obtido pelo Banner da Gala.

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

### Fichas por gols

- Taxa inicial de discussão: **1 Ficha da Gala por gol do time do jogador**.
- A contagem soma os gols do time do jogador em todas as partidas da competição.
- As fichas são creditadas **uma vez, quando a competição termina**. A tela de encerramento mostra a conta, por exemplo: “18 gols na competição → 18 Fichas da Gala”.
- Competição incompleta ou abandonada não paga fichas.
- O evento configura quais modos e competições são elegíveis; isso evita premiar atividades que não façam parte da competição pretendida.
- O ganho usa o resultado da competição, não uma missão diária paralela. Desafios adicionais podem existir, mas não substituem essa fonte principal.

Essa regra conecta diretamente a moeda ao futebol jogado: marcar gols avança o saldo e a conclusão fecha o pagamento. Antes de definir preços, é preciso medir quantos gols e quantas competições elegíveis os jogadores costumam concluir. Assim o banner não fica inacessível para quem joga pouco nem barato demais para quem joga muito.

### Crédito confiável e sem duplicação

O crédito deve usar o histórico de competições e ser aplicado só uma vez por jogador, evento e competição. Repetir a sincronização não pode gerar novas fichas.

Há um cuidado técnico a resolver antes de qualquer implementação: os relatórios online são gravados pelo servidor, enquanto o endpoint atual de histórico solo aceita do cliente o relatório da competição. Como fichas podem ser gastas, a quantidade de gols precisa ser validada ou calculada a partir de dados confiáveis também no solo; não se deve conceder saldo de valor com base apenas num número enviado pelo cliente.

## Moeda e ciclo de vida

**Fichas da Gala** ficam separadas das moedas normais da conta e só servem para conteúdo da Gala. Não há conversão em moedas comuns nem compra direta de fichas com dinheiro na proposta atual.

Para eventos diferentes, a moeda e o saldo devem ser isolados por evento ou série, para que uma ficha de uma campanha não compre itens de outra. Se a Bola de Ouro voltar, a recomendação é manter a mesma série de fichas entre edições, desde que a loja futura realmente volte a aceitá-las. Essa recorrência ainda precisa ser decidida; sem ela, guardar saldo indefinidamente pode deixar a moeda sem utilidade.

A janela de ganho e a janela de gasto podem ser separadas. Uma possibilidade é encerrar os sorteios junto com o evento e manter a loja direta por um curto período de encerramento. Depois, o saldo permanece guardado para a próxima edição da mesma série. As datas e o prazo ainda não estão definidos.

## Loja da Gala

A loja reúne recompensas compradas diretamente com Fichas da Gala, como cosméticos temáticos, itens do Álbum ou outros conteúdos definidos para a edição. O saldo e o custo ficam visíveis antes de cada compra.

**Harry Kane Única não aparece como compra direta, prêmio de trilha, missão ou recompensa alternativa.** O Banner da Gala é o caminho de aquisição dele. A loja pode ter outras recompensas diretas, mas não uma rota que contorne o banner para o Kane.

## Banner da Gala

- É um banner configurado para a edição do evento e pago com a moeda correspondente.
- Harry Kane Única é o destaque exclusivo do evento e só pode sair desse banner.
- O banner pode conter outras cartas e raridades; a exclusividade significa que o Kane não é adquirido por outra rota.
- A interface deve mostrar as chances, o contador de garantia e como cópias repetidas são tratadas.
- Recomendo uma garantia explícita do Kane após um limite de tentativas, para que a única rota de aquisição não dependa indefinidamente de sorte. O custo por tentativa, as chances e o limite precisam ser calibrados juntos, depois de estimar a renda de fichas por competição.
- Se o jogador já tiver o Kane, uma repetida precisa ter um destino útil e explicado antes do evento abrir — por exemplo, compensação definida para aquela edição. O tipo de compensação ainda está em aberto.

## Experiência do jogador

1. Na tela Eventos, escolhe entre **Eventos principais** e **Eventos menores**.
2. Ao abrir uma campanha principal, vê sua visão geral, atividades, moeda e prazo.
3. Ao concluir uma competição elegível, vê gols contabilizados, fichas recebidas e novo saldo.
4. Na aba **Loja** da campanha, escolhe recompensas diretas; na aba **Banner**, consulta destaque, chances, garantia e repetidas antes de gastar.
5. Eventos menores continuam na aba própria da tela Eventos, com objetivos e recompensas proporcionais ao seu escopo.
6. No encerramento, o jogo informa o que fecha e o destino do saldo guardado.

## Identidade do evento

A arte do Kane já criada serve de referência para esta edição: azul-marinho, ouro envelhecido, luz de cerimônia e pinceladas em vermelho e branco ligadas à Inglaterra. A Bola de Ouro é o motivo visual central. Evitar símbolos da Champions League, incluindo a bola estrelada, e evitar copiar a identidade de outro jogo.

Eventos futuros mantêm a estrutura de navegação, mas podem ter linguagem visual e moeda próprias. A consistência vem da organização e da clareza do fluxo, não de reutilizar o tema da Gala em todos eles.

## Assets necessários para a campanha

O conjunto da Bola de Ouro fica focado na campanha e nos cosméticos da loja:

- **Arte principal da Gala:** imagem horizontal para a entrada do evento e o topo da página. Pode fornecer recortes para Visão geral e Banner, evitando duas ilustrações quase iguais. A carta atual do Kane entra como destaque no banner.
- **Ícone das Fichas da Gala:** medalhão dourado com relevo de bola e louros, legível em tamanho pequeno, sem placa quadrada externa.
- **Moldura de avatar:** aro transparente que encaixa fora do retrato circular, com detalhes de metal dourado e azul-noite, sem cobrir o rosto.
- **Fundo de perfil:** capa horizontal de noite de gala futebolística. A composição precisa continuar clara quando recortada na proporção já usada pelo perfil.
- **Moldura da carta do Kane:** contorno ornamental que segue a silhueta de escudo da carta, preservando o jogador e a arte interna. É exclusiva dessa Única e só pode ser aplicada quando a conta possui o Kane. O nível 1 usa a moldura padrão do jogo, sem asset temático adicional; as quatro artes próprias correspondem aos níveis 2–5, com detalhe crescente e o nível 5 como ápice.
- **Estilo de nome de perfil:** não é um bitmap; é uma combinação de família tipográfica, cor e acabamento do texto. A direção sugerida é uma serifada elegante com ouro discreto, diferente do estilo Lendário existente.

A carta Única e a arte de fundo do Harry Kane já existem e devem ser reaproveitadas. O Banner 3 sazonal fica fora deste conjunto; esta campanha usa o banner que pertence à própria página da Bola de Ouro. **Não são necessários ícones para cada atividade ou missão.** A comparação visual apresenta cinco posições lado a lado: nível 1 com a moldura padrão do jogo e níveis 2–5 com quatro arquivos temáticos próprios. Cada arquivo temático contém somente o ornamento externo, com interior e exterior transparentes; a carta é aplicada atrás da moldura depois. Nenhum desses assets foi integrado ao jogo.

## Decisões que continuam abertas

- Quais modos contam como competição elegível e se a janela considera o início ou a conclusão da competição.
- Se alguma atividade interna deve conceder fichas adicionais ou se as atividades ficam só com recompensas próprias.
- Se competições repetíveis podem gerar fichas sem limite ou se alguma regra de elegibilidade/limite é necessária.
- Se a Bola de Ouro será uma série recorrente e, portanto, se as fichas permanecem válidas entre edições.
- Custo do sorteio, chances, garantia do Kane e volume esperado de fichas.
- Como tratar cópias repetidas do Kane.
- Até quando a loja fica disponível depois que o banner encerra.
- Qual será o catálogo e a janela de cada rotação sazonal do Banner 3.

Essas decisões podem ser discutidas separadamente. Por enquanto, a proposta fixa apenas a direção: **um evento principal reutilizável, atividades e missões dentro da aba dele, eventos menores atuais preservados como independentes, moeda conquistada na competição por gols e creditada ao concluir a competição, e Harry Kane obtido exclusivamente pelo banner do evento**.

## Notas para uma futura implementação

Este trecho é planejamento, não autorização para implementar:

- O evento principal deve ser configurável para reutilização e relacionar atividades, moeda, loja e banner sem regras específicas da Gala espalhadas pelo Banner 3. Os eventos menores existentes continuam sendo entidades independentes, salvo vínculo explícito.
- A concessão de fichas precisa ser autoritativa e idempotente para os modos elegíveis.
- A conta solo precisa validar ou calcular no servidor os gols usados no pagamento.
- Compras e sorteios precisam debitar a moeda no servidor, com proteção contra saldo insuficiente e repetição de chamadas.
- Qualquer mudança aprovada deve atualizar catálogo, UI, persistência, testes e documentação do domínio. A migração do contador de pity para um identificador de banner pode fazer parte do trabalho se continuar necessária após revisar o código.
