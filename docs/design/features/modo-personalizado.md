# Feature: Modo Personalizado (produto, fluxo e validação)
**Data**: 2026-11-20 · **Tamanho**: G · **Status**: planejado (revisão 2, com mapa do código)
Plano técnico, fases e testes: [modo-personalizado-implementacao.md](modo-personalizado-implementacao.md).

## Pitch
No modo com conta, o jogador desenha a própria competição: formato, economia, quais jogadores aparecem, características, projetos, técnicos e como os bots jogam. Salva como **modelo**, joga no solo ou cria uma sala online com ele. Existe só para diversão: não rende nada para a conta.

## Decisões fechadas (usuário, 2026-11-20)
- A competição personalizada **não vale** ranking, conquistas, eventos, missões da conta, temporada, moedas, pacotes, recordes nem estatísticas. **Só grava o próprio histórico** (aba Personalizadas, abaixo) e os modelos salvos, nada mais na conta.
- O mural de missões da própria competição sorteia ofertas compatíveis com as regras escolhidas, inclusive características, táticas, formações, cartões, lesões e limite de reservas. Isso vale no solo e no online, também ao renovar o mural. Missões já aceitas em saves antigos mantêm o progresso.
- Ao retornar do relatório de uma competição personalizada para a home, não aparece nem é aguardado o modal de recompensas do Álbum.
- O jogador pode **salvar** as regras e **reusar** depois, no solo e no online.
- Muita personalização, mas a tela precisa ser simples, clara e intuitiva.
- Os bots saem do **mesmo pool filtrado** do jogador.
- Bots poderem ter características especiais (ou não) entra no escopo.
- Toda opção tem validação: nada de valor impossível, combinação quebrada ou estado travado.

## Princípios
1. **Caminho oficial intocado.** Sem modelo, o jogo roda exatamente o código de hoje. As regras padrão são as constantes atuais, e o teste dourado do motor continua idêntico.
2. **Controle que não deixa errar.** Prefira seletores com poucas opções e passos fixos a campo numérico livre. Os limites de cada controle mudam conforme as outras escolhas (ex.: classificados dependem do número de times). O erro é evitado antes, não mostrado depois.
3. **Três camadas de complexidade.** Modelo pronto, depois mesas com o básico, depois "avançado" recolhido.
4. **Resumo vivo.** Uma frase em português, número de jogos do jogador, duração estimada e um selo de saúde (Pronta, Atenção, Bloqueada).
5. **Tudo reversível.** Cada item alterado leva um ponto e um "restaurar". Um botão "voltar ao padrão" por mesa e geral.
6. **Congelado ao começar.** Regras copiadas para a campanha. Editar o modelo depois não muda uma competição em andamento.

## Fluxo do começo ao fim
A porta de entrada são os dois botões que já existem, **Solo** e **Multiplayer**. Cada um ganha uma etapa nova logo depois do toque, a escolha do modo:

```
Início → [Solo]  ou  [Multiplayer → Criar sala]
  → Escolha do modo
       Clássico (o fluxo de hoje, sem nenhuma mudança)
       Personalizado
            → Meus modelos (lista, novo, duplicar, renomear, apagar, modelos prontos)
            → Editor: mesas + resumo vivo (salvar modelo a qualquer momento)
            → Revisão (resumo, jogos, duração, saúde, avisos)
  → seguimento normal: escudo → técnico → formação → montagem do time → liga/mata-mata
  → relatório com faixa "Personalizada: não vale ranking nem recompensas"
```
- **Solo** abre a escolha do modo antes da dificuldade. **Multiplayer** só mostra a escolha ao tocar em "Criar sala". Quem entra numa sala pelo código não escolhe nada, vê as regras da sala.
- **Clássico** é exatamente o fluxo atual (formato fixo para conta, dificuldade na tela seguinte). **Personalizado** substitui as telas de formato e de dificuldade, porque as duas passam a viver nas regras.
- Na escolha do modo, o último modelo usado aparece como atalho ("Jogar de novo com Copa dos 90"). Voltar de qualquer etapa devolve para a escolha do modo.
- **Visitante** (atualizado em 2026-11-28, substitui a decisão de 2026-11-20): sem conta, o solo Clássico e o solo Personalizado são livres e não salvam nada. A lista "Seus modelos" some, e Salvar modelo, Criar sala e entrar em sala abrem o aviso "precisa de conta" (`GUEST_PLAY_FEATURES`).
- Online: o anfitrião escolhe o modelo ao criar a sala. Convidados veem o resumo e o selo antes e depois de entrar, e podem "salvar este modelo" na própria conta. A sala mostra "comporta até N jogadores" conforme o pool.
- Reabrir uma campanha salva restaura as regras junto, sem pedir nada.

## Entrada e organização da tela
- **Entrada:** botão Personalizado na Início, só sem campanha salva (ver Atualização de fluxo no fim). Livre para visitante no solo (sem salvar modelo nem criar sala).
- **Organização atual (2026-12-06):** nove mesas em três grupos, com ligação entre as regras. Ver [modo-personalizado-reorganizacao.md](modo-personalizado-reorganizacao.md), que substitui a lista abaixo.
- **Organização original em 3 blocos**, para a lista de mesas nunca virar uma parede: **Competição** (Formato, Partida, Bots), **Elenco** (Montagem do time, Jogadores disponíveis, Características) e **Clube e economia** (Clube, Economia). Cada bloco é um grupo no menu, cada mesa um card.
- **Modo Rápido** (padrão para quem nunca editou): 6 escolhas (tipo e tamanho, dificuldade dos bots, pool pronto, características, palpites, reforços). Botão "Ver tudo" abre o Completo.
- **Modo Completo:** 7 mesas, cada uma um card com resumo de uma linha e contador de itens alterados.
- **Celular:** uma tela por vez, rodapé fixo no padrão `RoundActionDock` ([Salvar] [Revisar]). **PC:** menu de mesas à esquerda, painel no centro, resumo fixo à direita.
- **Protótipo antes de ligar:** `#proposta-personalizado` para aprovação (padrão do projeto), sem efeitos de enfeite.
- Nome na interface: "Personalizada" para o modo e "Modelo" para o conjunto salvo (confirmar com o usuário).

## As oito mesas e suas validações
Legenda: **F** fácil (já parametrizado), **M** médio (precisa de parâmetro), **D** difícil (calibração). Faixas entre parênteses são os limites do controle. A numeração é só a ordem deste texto.

### 1. Formato
| Regra | Controle | Validação e dependências |
|---|---|---|
| Tipo | liga, liga + mata-mata, grupos + mata-mata, mata-mata | muda os controles abaixo |
| Times | passo (4 a 36) | passo 2 em liga e grupos (ímpar deixa a liga incompleta, hoje é bug). Mínimo 16 em liga + mata-mata. Mata-mata só 4, 8, 16 ou 32 (com 32, a 1ª fase "16 avos de final" reaproveita a rodada playoffs). Nunca menor que os humanos |
| Ida e volta (liga) | sim ou não | rodadas derivadas: jogos por rodada fixos, `rodadas = pernas × (times − 1)` |
| Rodadas (liga + mata-mata) | passo (1 a times − 1) | aviso se menor que times − 1: "tabela incompleta" |
| Classificados | passo (16 a 24, até times) | acima de 16 cria playoff, a tela explica diretos e playoff. Com 24 classificados (padrão) vale o sorteio da Champions: playoffs por faixa (9º/10º × 23º/24º, 11º/12º × 21º/22º, 13º/14º × 19º/20º, 15º/16º × 17º/18º) e oitavas em que cada par de cabeças (1º/2º, 3º/4º, 5º/6º, 7º/8º) pega os vencedores de uma faixa de playoff, sorteando qual cabeça enfrenta qual vaga (cai em lados opostos da chave). O sorteio das oitavas sai quando os playoffs terminam (`r16DrawPending` na chave), e até lá a aba Chaveamento mostra as oitavas como "A definir". Quartas e semi seguem a chave. Outras linhas de corte mantêm a chave fixa (`createKnockoutBracket`) |
| Grupos | lista de combinações válidas | 8×(2 a 4), 4×(4 a 8), 2×8. Classificados fixos em 16 (hoje não validado, entra) |
| Pernas do mata-mata, final única | 1 ou 2, sim ou não | com 1 perna todo confronto vira jogo único em campo neutro (comportamento atual, avisar) |
Estado: F para a estrutura. As recompensas por preset hoje são reescritas ao normalizar, isso muda (ver implementação).

### 2. Partida
| Regra | Controle | Observação |
|---|---|---|
| Dificuldade dos bots | 5 níveis atuais | já é o `DIFFICULTY_LEVELS` (F) |
| Curva por fase | padrão ou plana | plana = sem multiplicador crescente (F) |
| Lesões | desligadas, normais, frequentes | multiplicador 0, 1 e 2 sobre as probabilidades (M) |
| Cartões e suspensões | desligados, normais, rigorosos | desligado também zera a suspensão por 3 amarelos (M) |
| Bônus do Álbum | ligado ou desligado | desligado dá partida "só de cartas", igual para todos no online (M) |
| Prorrogação e pênaltis | fase posterior | (M a D) |
Fora: tempo de jogo, ritmo, chances por partida, gol fora. Mudam o total de gols e invalidam a calibração (D).

### 3. Economia
| Regra | Controle | Validação |
|---|---|---|
| Moedas iniciais | passo 100 (0 a 3000) | só da competição, não toca a conta |
| Pontos por partida | os seis valores atuais (0 a 1000, inteiros) | tudo zero gera aviso "sem moedas, loja e projetos ficam sem uso" |
| Preço da loja | 0,5×, 1×, 1,5×, 2× | os valores de venda e o piso do mercado acompanham o mesmo fator, para nunca haver lucro em comprar e vender |
| Palpites | desligados, teto 100, 200, 400 ou 800 por rodada | multiplicadores seguem fixos. O teto de 200 da conta continua valendo no oficial |
| Reforços | os campos atuais | janela e opções validadas (3 a 6, janela até as rodadas) |

### 4. Montagem do time (como o elenco nasce)
É a mesa que mais muda a sensação do jogo. O jogador escolhe um **método** e cada método mostra só os controles que fazem sentido para ele.

| Método | Como funciona | Solo | Online | Esforço |
|---|---|---|---|---|
| **Draft clássico** | 13 escolhas entre opções, com vetos (o de hoje) | sim | sim, em sequência (cada carta vai para um só jogador) | F |
| **Draft de pacotes** | cada rodada abre um pacote e você fica com uma carta | sim | sim | M (a geração de pacote já existe) |
| **Time sorteado** | o sistema monta um time equilibrado, com poucos re-sorteios por pessoa | sim | sim | M |
| **Estilo do draft** (`build.draftStyle`, implementado 2026-11-20) | livre, só craques (40% de maior nota do pool) ou azarão (50% de menor nota). Filtra o pool antes do sorteio, então vale no solo e no online e mantém a garantia de posição. Se a faixa não render opções, a rodada usa o pool inteiro. Modelos antigos sem o campo seguem como livre | sim | sim | P |
| **Clube sorteado** (`draftStyle: 'club'`, 2026-11-20) | igual ao país sorteado, mas por clube, só entre os clubes liberados no pool. O escudo da rodada fica no topo do draft | sim | sim | P |
| **Preço da loja e venda** (`economy.shopPricePct`, `sellPricePct`) | 0 a 1000% do preço do jogo nos itens da loja e no valor da venda de reservas | sim | sim | P |
| **Prorrogação** (`match.extraTime`, 2026-11-20) | desligada, o mata-mata empatado vai direto aos pênaltis | sim | sim | P |
| **País sorteado** (`draftStyle: 'nation'`) e **filtro de países** (`pool.nations`, 2026-11-20) | o filtro limita o pool (e os bots) a países escolhidos, vazio = todos, e a viabilidade confere posições com o pool restrito. No país sorteado, cada escolha (e cada veto) sorteia um país com opções suficientes para as vagas que faltam e oferece só jogadores dele, senão usa o pool inteiro | sim | sim | P |
| **Reservas e banco** (`build.reserves`, `build.benchLimit`, 2026-11-20) | quantas reservas o elenco inicial tem (0 a 7, padrão 2, então 11 a 18 cartas) e quantas o banco aceita ao longo da competição (0 a 40, padrão 20, o limite do jogo oficial). Com o banco acima do limite a rodada não começa até vender. Vale no solo e na sala, em todos os métodos | sim | sim | M |
| **Híbrido** | uma parte do elenco por um método e o resto por outro (ex.: 6 escolhidos e 7 sorteados) | sim | sim | M |
| **Meu Álbum** | monta o time só com as cartas que você tem, em uma tela de montagem | sim (o solo não ganha nada, então não há o que trapacear) | depois, ver custo abaixo | M no solo, D no online |
| **Começar de baixo** | elenco bronze sorteado mais moedas iniciais para melhorar na loja | sim | sim | M (junta pool, moedas e loja) |
| **Leilão** | os jogadores dão lances por cada carta com moedas **da competição** (nunca da conta). Pode usar uma verba própria do leilão, separada das moedas da loja | não | sim | D (fluxo novo) |

Controles gerais, valendo para qualquer método:
| Regra | Controle | Validação |
|---|---|---|
| Opções por escolha | 3 a 8 (padrão 6) | só nos métodos com escolha |
| Vetos | 0 a 8 (padrão 4) | |
| Nota mínima das opções | passo 5 | precisa existir carta suficiente no pool |
| Banco | 2 a 7 (padrão 2) | o total de escolhas passa a ser 11 + banco. Hoje o 13 está fixo em 8 lugares do cliente e do servidor, passa a ser parâmetro |
| Re-sorteios (sorteado e pacotes) | 0 a 5 | |
| Escolha do técnico | livre, sorteado ou fixo | sorteado respeita a lista da mesa Clube |
| Escolha da formação | livre, sorteada, ou a preferida do técnico | sorteada só entre as montáveis pelo pool |
| Capitão e batedores | livre ou sorteado | |
| Ordem do draft online | sequência fixa, invertida a cada rodada ("cobra") ou sorteada | só no online |
Atenções:
- **Meu Álbum** no online lê o álbum de cada jogador no servidor no início da sala. Álbuns grandes têm milhares de linhas, então o custo precisa ser medido antes e a ideia mais provável é um teto de raridade combinado na sala. Fica depois do solo e é decidido com o custo na mão. O nível e o bônus de página congelados do Álbum continuam como hoje.
- Combinação que não fecha elenco (por exemplo Meu Álbum com menos de 11 cartas) é **bloqueada na revisão** com a explicação do que falta.

### 5. Jogadores disponíveis (pool)
| Regra | Controle | Validação |
|---|---|---|
| Raridade | múltipla escolha | ao menos uma |
| Nota | faixa (64 a 97) | a viabilidade abaixo |
| Posições, nações, clubes, temporadas | listas e faixa de anos | não existe flag "histórico", usa a temporada da carta |
| Banidos e liberados | busca por carta | no máximo 100 cartas |
**Contador ao vivo:** "1.240 cartas. Comporta até 6 jogadores." **Viabilidade** (calculada em `shared`, bloqueia o início): cartas por papel em número suficiente para humanos × vagas da formação, goleiro extra para o banco dos bots, cartas prata ou bronze para contratação de emergência, cartas de nota alta para o reforço de nível 5 e para o Olheiro, cada formação permitida montável.

### 6. Características especiais
| Regra | Controle | Validação |
|---|---|---|
| Quais existem | marcar e desmarcar uma a uma ou por família (35 elegíveis) | vazio zera as chances sozinho, o Turbinar some da loja e avisa que Filosofia perde efeito |
| Chance no draft | 0 a 100% (passo 5), padrão 25 | |
| Chance no reforço | 0 a 80% (passo 5), padrão 40 | |
| Turbinar | ligado ou desligado | |
Características aposentadas continuam existindo em cartas antigas. Nada de editar valores de efeito (D).

### 7. Clube
| Regra | Controle | Validação |
|---|---|---|
| Projetos | por projeto: ligado, nível máximo (1 a 5), nível inicial | inicial no máximo igual ao máximo. Desligar um projeto some da tela (M) |
| Custo dos projetos | 0,5×, 1×, 1,5×, 2× | |
| Técnicos permitidos | lista | ao menos 4, para o sorteio e a troca funcionarem |
| Formações e táticas | lista | ao menos 2 de cada. Cada formação precisa ser montável pelo pool |
| Filosofia | ligada ou desligada | desligada zera os pontos e esconde a árvore |

### 8. Bots
| Regra | Controle | Validação |
|---|---|---|
| Força | os 5 níveis (mesmo controle da Partida) | |
| Origem dos jogadores | sempre o mesmo pool (decidido) | a faixa de nota acompanha o pool: se não há candidato, escolhe o mais próximo e garante 11 titulares e 1 goleiro de banco |
| Características dos bots | nenhuma, poucas (15%), muitas (40%) | sorteadas do conjunto liberado na mesa Características. Sem característica nenhuma o bônus fixo atual continua só no caminho oficial |
| Formações e táticas | as permitidas na mesa Clube | |
Risco D: característica em bot muda a calibração. Entra na fase 3 depois de uma simulação em lote que mede o quanto isso pesa, e o modelo pronto "Caos" nasce dessa medição.

## Modelos prontos (pontos de partida)
Clássico (as regras de hoje), Maratona (liga ida e volta), Copa (grupos + mata-mata), Relâmpago (mata-mata de 8), Só Lendas (pool de nota alta), Hardcore (bots fortes, lesões frequentes, sem palpites), Caos (características altas, bots com características), Bolso Apertado (moedas baixas, loja cara), Do Zero (começar de baixo), Sorte Grande (time sorteado), Pacotão (draft de pacotes). Cada um é só um conjunto de valores, validado nos testes.

## Cardápio de ideias (para escolher o que entra)
Tudo o que o usuário pode querer, já classificado pelo que o código aguenta hoje. As fases estão no documento de implementação.

| Ideia | Onde mora | Esforço | Fase |
|---|---|---|---|
| Formato, pontos, reforços, pool, filtros, dificuldade, curva | Formato, Economia, Jogadores, Bots | F a M | 1 |
| Draft clássico com opções, vetos, banco | Montagem | F a M | 1 |
| Técnico, formação e capitão sorteados | Montagem | M | 3 |
| Draft de pacotes, time sorteado, híbrido, começar de baixo | Montagem | M | 3 |
| Características por conjunto e chance, bots com características | Características, Bots | M a D | 3 |
| Projetos, técnicos, formações e táticas permitidos, Filosofia ligada ou desligada | Clube | M | 3 |
| Lesões, cartões e suspensões por nível, bônus do Álbum ligado ou desligado | Partida | M | 3 |
| Ordem do draft online (cobra, sorteada) | Montagem | M | 3 |
| Meu Álbum no solo | Montagem | M | 4 |
| Meu Álbum no online (com teto de raridade) | Montagem | D, custo de leitura a medir | 4 |
| Leilão online | Montagem | D, fluxo novo | 4 |
| Prorrogação e pênaltis ligados ou desligados, desempates, mando | Partida, Formato | M a D | 4 |
| Regras malucas (cartas de modificador): gol de goleiro em dobro, rodada-surpresa, capitão dobrado | nova mesa Modificadores | D, cada uma muda o motor | depois, uma de cada vez |
| Tempo de jogo, ritmo e chances por partida | fora | D, quebra a calibração | não |

## Salvar, duplicar e reusar
- Até **20 modelos** por conta. Nome de 1 a 40 caracteres. Salvar, renomear, duplicar, apagar.
- Aviso de alterações não salvas ao sair. Salvar não obriga a jogar e jogar não obriga a salvar.
- Modelo antigo abre em versões novas: campos novos recebem o padrão, valor que deixou de ser válido é ajustado com aviso ("ajustamos X para Y").
- Fase 4: código de compartilhamento (colar para importar, sempre revalidado).

## Online
- O anfitrião escolhe o modelo ao criar a sala. Pool pequeno limita a quantidade de jogadores da sala.
- Ao iniciar, o servidor revalida com o número real de humanos e bloqueia com mensagem clara se faltar pool ou times.
- Regras travam quando o draft começa. Reiniciar a sala mantém as regras. Editar no lobby é fase 2.
- Convidados (2026-11-28): o solo Clássico e o Personalizado são livres, só as salas e salvar modelo pedem conta.

## Histórico das personalizadas (feito em 2026-11-20, a pedido do usuário)
- **Onde:** no Histórico da conta, duas abas: **Padrão** e **Personalizadas**. A aba escolhida sobrevive a abrir um relatório e voltar. Privada: só a própria pessoa vê.
- **Molde:** igual ao histórico padrão (cartões de 10 por página, relatório completo ao abrir, `ReportPage` com `historyEntry`), com o mesmo filtro de temporada (mesmo título e mesmo seletor, `HistoryFilters.tsx`), sem pontos e sem dificuldade. A linha "Classificação na liga" aparece nos dois históricos, no solo e no online, quando o formato tem tabela e o resumo não é parcial (padronizado em 2026-11-20: antes só o online gravava a posição, o solo grava a posição real a partir dessa data e os antigos seguem sem). O cartão mostra o **modelo** (nome do modelo pronto quando as regras são idênticas, senão "Regras próprias").
- **Regras completas:** cada linha guarda as regras jogadas. Ao abrir, um painel "Competição personalizada" (recolhido) lista todas as seções do resumo do editor, com o que difere do padrão em dourado.
- **O que entra:** competições terminadas (campeão ou eliminado, inclusive resumo parcial) no solo e no online. Competição interrompida (sala fechada antes do fim) não entra. Nada alimenta ranking, recordes, perfil, conquistas, eventos nem missões.
- **Retenção:** guarda o relatório completo de todas as competições, sem resumir as antigas (decidido em 2026-11-20 depois de medir: ~14 KB por competição com 18 cartas e 17 partidas, então 1.000 competições ocupam ~14 MB, e o arquivamento do padrão custaria leituras que crescem com o histórico). As regras ficam sempre.
- **Dados:** tabela `custom_competition_history` (migração 0063), chave única `(user_id, source_key)`. Solo grava por `POST /api/account/custom-history` (regras revalidadas no servidor), online grava o servidor da sala. Leitura: `GET /api/account/custom-history?page=N`. Código: `server/custom-history.ts`, `client/src/pages/account/CustomHistory.tsx`, `client/src/components/custom/RulesRecap.tsx`.
- **Custo no D1:** por competição terminada, 1 gravação da linha (INSERT OR IGNORE), sem leitura prévia e sem arquivamento. Abrir a aba (com ou sem temporada, pelo índice `(user_id, completed_at)`): 1 contagem e 1 leitura de 10 linhas. Sem varredura nem N+1.

## O que NÃO vamos fazer
- Editar números crus de força, atributos ou valores de efeito de características.
- Mudar tempo de jogo, ritmo ou chances por partida.
- Regras escritas em código livre.
- Dar qualquer recompensa de conta nesse modo, ou gravar qualquer coisa dele na conta (a não ser os modelos salvos).
- Duplicar a tela de formato: ela é substituída pela mesa Formato.
- Permitir regra que gere estado travado (a validação bloqueia).

## Impactos fixos do projeto
- **PC e celular:** os dois, com layouts próprios (uma tela por vez no celular, três colunas no PC).
- **Guia:** o treino não muda (formato e regras próprios, sem modelo). A Consulta ganha uma seção curta sobre o modo. O texto de pontos de Filosofia avisa que a escala depende do formato.
- **Novidades:** entra quando a fase 1 for publicada.
- **D1:** ver o custo por ação no documento de implementação.


## Atualização de fluxo (2026-11-20)
A etapa "Clássico ou Personalizado" depois de Solo e Criar sala foi removida a pedido do usuário. **Jogar solo** e **Multiplayer** voltaram a ser sempre o jogo oficial. O **Personalizado** é um botão próprio na Início, dividindo com o Multiplayer a linha de baixo, e só aparece quando não há campanha salva (com campanha salva a linha tem "Nova campanha" e "Remover campanha"). **Remover campanha** pede confirmação, apaga o save atual e mantém o jogador no Início. **Personalizado** leva à lista de modelos e ao editor, e as regras prontas saem por **Jogar solo** ou **Sala**. Desde 2026-11-20 a sala aceita todas as regras (sorteado, híbrido, Meu Álbum e Escolher do Álbum). Quem não tem conta vê o aviso de conta ao tocar em Personalizado.

## Atualização de 2026-11-20 (segunda rodada)
- **Novos controles:** filtro de países do pool (`pool.nations`), estilo do draft (`build.draftStyle`: padrão, só craques, azarão, país sorteado).
- **Modelos prontos:** 8 (Clássico, Copa, Relâmpago, Hardcore, Só Lendas, País Sorteado e Azarão), cada um com arte própria em `/objects/preset-*.webp`. As opções do editor (estilo, como montar, recrutamento, catálogo) usam `/objects/opt-*.webp`. Ambos gerados com o Codex CLI no acabamento grafite e ouro.
- **Editor:** no celular, três grupos em cima e as mesas do grupo escolhido embaixo (sem rolagem lateral). Campos numéricos aceitam digitação, o valor vale ao sair do campo (faixa e passo respeitados). O texto "como no jogo" virou "Padrão".
- **Ainda não feito** (precisa de decisão do usuário): quantidade de reservas (hoje 11 + 2 fixos, mexe em ~50 arquivos), Álbum no online (o servidor não lê o Álbum), draft de pacotes, leilão online (o histórico das personalizadas foi feito em 2026-11-20).


## Atualização de 2026-11-20 (terceira rodada: variações e organização)
- **Novas regras:** filtro de clubes (`pool.clubs`, pelo nome do escudo, combina com os países, 216 clubes) e evolução dos bots (`bots.growth`: Constante, Tardia, Padrão, Rápida). A evolução reformata só o ponto da competição que a curva oficial lê (`shapeCampaignProgress` em `difficultyCurve.ts`), então todas terminam na mesma final e nenhuma sai da curva calibrada. O time do bot só leva a marca `botGrowth` quando não é Padrão: o caminho oficial e o golden do motor não mudam. Modelos antigos sem os campos abrem com o padrão.
- **Modelos prontos:** 12, em três grupos (Formatos, Desafios, Elenco), com os novos Maratona, Caos, Do Zero e Sorte Grande (arte própria em `client/public/objects/preset-*.webp`).
- **Sortear (Surpreenda-me):** `surpriseRuleSet` monta regras ao acaso só com o que o editor oferece e sempre devolve regras válidas. **Cobre todas as seções** (formato com rodadas, confrontos, recrutamento e créditos por partida, economia, partida, projetos do clube, características liberadas, pool com países ou clubes e faixa de nota, montagem com método, reservas, banco, formações, técnicos, táticas, escudos, Prime e filosofia, e os bots com origem e características). Fica de fora só o que depende do Álbum da conta (fonte de cartas e escolha do Álbum), porque o sorteio não conhece as cartas de quem vai jogar. Coerência embutida: sem características liberadas, o draft e os bots não sorteiam; bots lendários ou imortais ficam abaixo de `BOT_TRAIT_HARD_PCT`; o nível inicial de um projeto nunca passa do máximo. Se uma combinação não valida, o sorteio tenta de novo e, depois de 10 tentativas, larga os filtros do pool. O teste `botTraits.test.ts` falha se um campo novo das regras não for sorteado (ou não entrar na lista de fixos de propósito).
- **Características dos bots:** `botTeamFor` sorteia só entre as que um bot aproveita (`botTraits.ts`). Ficam de fora as que dependem de créditos, missões, apostas, banco, capitão ou pontos escolhidos pelo jogador. Gols só para quem joga no meio ou na frente, as que dependem de uma situação rara saem com metade do peso e cada repetição no mesmo time pesa menos. Cartas que já têm a característica não recebem outra. **Força medida** (mesmo time contra ele sem características, 200 jogos, controle com o mesmo mando: 53% de vitórias): 25% de chance leva a cerca de 70% e 50% a cerca de 81%. É uma dificuldade extra de verdade, e o editor avisa em bots lendários ou imortais com 30% ou mais. Não há tela que mostre o elenco do adversário, então hoje o jogador só percebe as características pelo jogo.
- **Organização:** faixa de situação no celular (mesas alteradas, cartas no pool, jogos, pendências), duplicar modelo, "Tudo no padrão" com confirmação, aviso ao sair com mudanças não salvas e seletor com busca e escudos para países e clubes (`FilterPicker`).
- **Código de compartilhamento:** agora em UTF-8 (nomes com acento falhavam em `btoa`). Códigos antigos continuam abrindo.
- Custo de D1: nenhum novo (tudo roda no cliente e no motor compartilhado; as regras novas já cabem na mesma linha de modelo salvo).

**Ajuste de interface (2026-11-20, feedback do usuário):** as abas do editor usam as abas do jogo (`Tabs`, `ui-tabs--equal` no celular em dois níveis, `ui-tabs--side` no PC), sem chips: a situação das regras virou uma linha de texto. O topo não fica vazio: leva o controle Sair, como nas telas da competição (`TopBar title=""`), e a barra fixa de baixo só tem Salvar, Sala e Jogar solo (ou Sortear e Criar do zero na lista).
**Resumo fixo no celular (2026-11-20):** abaixo de xl o resumo é o `RulesSummaryDock`, dentro da barra fixa em cima de Salvar, Sala e Jogar solo. Recolhido mostra uma linha (grupos alterados, cartas no pool, jogos ou pendências) e abre para o resumo completo, com erros e avisos. No PC continua a coluna da direita.
**Compartilhar por link (2026-11-20):** o botão do editor virou "Compartilhar regras": gera `/?regras=<código>`, abre a folha de compartilhar do aparelho (ou copia o link). Quem abre o link, já com conta, cai direto no editor com as regras (o `App.tsx` leva à fase `custom_models` e a `CustomModelsPage` lê e limpa o parâmetro). A caixa no fim da lista aceita link ou código. O aviso de sala trocou o texto longo por um título curto e o botão "Deixar pronto para sala".
**Animação do país sorteado (2026-11-20, ligada ao draft; vale também para o clube sorteado desde 2026-12-02):** `components/motion/NationDraw.tsx`, vista também em `#animacoes?s=pais`. Um tambor de bandeiras (perspectiva, ponteiro que clica, recuo antes de girar, freada com passada além do ponto) para no país da rodada e o nome aparece com o total de jogadores. **Termina aí**: as cartas do país são as opções do próprio draft e entram logo depois (decisão do usuário, a primeira versão mostrava cartas dentro da animação). Três versões porque o sorteio ocorre até 13 vezes por draft: primeira escolha (6,4 s), escolhas seguintes (4 s) e depois de um veto (4,65 s, o país anterior volta ao tambor). O usuário achou a primeira versão rápida demais e as durações subiram em 2026-11-20. Sem brilho, flash nem partículas, toque pula, movimento reduzido começa no fim. Desempenho: só transform e opacity (translate3d), bandeiras memorizadas, imagens pré-decodificadas, contagens em cache e contenção de layout no palco.

## Atualização de 2026-11-20 (quarta rodada: Escolher do Álbum, país sorteado ligado e auditoria solo x online)
- **Escolher do Álbum** (`build.method = 'album'`, só no solo): em vez do draft, a pessoa preenche as 13 vagas com cartas do próprio Álbum, uma posição por vez. Regras em `shared/game/ruleset/albumPick.ts` (`slotAccepts` usa o mesmo encaixe do draft, banco aceita qualquer carta, nunca a mesma pessoa duas vezes, `autofillAlbumPick` completa pelas vagas com menos opções). Exige `pool.source = 'album'`. `albumPickFormations` usa emparelhamento exato e só as formações que o Álbum monta ficam liberadas na escolha (`formationPlayable`, também no reducer). Reducer: `START_DRAFT` deixa as 13 vagas vazias, e `ALBUM_PICK_SET`, `CLEAR`, `AUTOFILL` e `CONFIRM` levam à revisão do elenco. A tela `AlbumPickPage` aparece no passo do draft (`DraftScreen` no `App.tsx`). Nas salas o servidor recusa (`method` diferente de draft). Custo de D1: nenhum novo, o Álbum já vinha na abertura.
- **País sorteado ligado ao draft:** `useNationDraw` decide quando toca (primeira escolha, rodada nova, veto) e `NationDrawOverlay` mostra a animação por cima do draft, pausando o relógio. Vale no solo e no online (para quem está na vez), pula com toque, Enter ou Esc, e não toca com movimento reduzido nem no treino. Durações: 6,4 s, 4 s e 4,65 s.
- **Auditoria solo x online** (somente leitura, 2026-11-20): todas as regras do RuleSet valem nos dois modos, exceto as que são só do solo (Álbum, sorteio, híbrido, escolher do Álbum), recusadas de forma explícita no servidor. Nada é gravado na conta em nenhum dos modos. Correções feitas: `restart_room` mantém os créditos iniciais, `submit_squad_review` só aceita formação liberada, quem cai antes de mandar a configuração fica com o primeiro técnico e a primeira formação liberados, `albumIds` nunca ficam nas regras da sala e o rascunho do modal de regras da sala não se perde mais a cada atualização. **Ainda abertas:** o Pacote Único ignora os filtros do pool (solo e online), e a restauração de uma campanha solo cujas regras deixam de validar volta ao padrão em silêncio.


## Atualização de 2026-11-20 (quinta rodada: tudo vale no solo e na sala)
Pedido do usuário: Meu Álbum, elenco sorteado, híbrido e Escolher do Álbum também no multiplayer. Agora a sala aceita todos.
- **Servidor:** `playerRules(room, player)` entrega as regras de cada jogador (com o pool "Meu Álbum", `pool.albumIds` são as cartas daquela conta). As cartas vêm do `competitionAlbumLevelSnapshot` que o hook `start_setup` do Worker já lê (chaves = cartas com `copies > 0`), então **não há leitura nova no D1**. O campo privado `RoomPlayer.albumOwnedIds` nunca vai nas views da sala, e o hook confere se o Álbum de cada humano dá conta das regras antes de começar (mensagem com o nome de quem não dá).
- **Draft:** `startRoomDraft` monta o início do draft. Sorteado: `autoPickSquad` (a mesma função do solo) monta os elencos e a sala vai direto à revisão. Híbrido: as primeiras cartas saem sozinhas e o draft segue só com as rodadas que faltam (`draftState.firstRound`). Meu Álbum: as opções vêm só das cartas do jogador e só as do próprio time saem do sorteio (a mesma carta pode estar em dois times). Recrutamento, pacotes e reforço também usam as regras do jogador.
- **Escolher do Álbum:** sem turnos. Cada jogador manda as 13 cartas (`submit_album_squad`) e o servidor confere cada uma com `placeAlbumCard` contra o Álbum dele. A sala segue quando todos os conectados mandam, ou depois de 5 minutos, e quem não mandou ou caiu fica com `autofillAlbumPick`. No cliente, `AlbumPickPage` guarda o elenco localmente na sala e mostra a espera depois de enviar.
- **Limites:** `maxHumansFor` não usa mais o pool único quando as regras usam o Álbum. As regras do Álbum só funcionam no jogo publicado (o servidor de desenvolvimento não lê o D1).
- **Corrigido junto:** o Pacote Único agora respeita os filtros de país, clube e nota (`passesPoolFilters`, solo e sala), e uma campanha solo cujas regras deixaram de valer segue no formato que já tinha, com aviso (`RULES_RESET_NOTICE`). Quem tem uma campanha personalizada salva e toca em Nova campanha cai nos modelos do Modo Personalizado, não no fluxo oficial.
- **Testes novos:** `server/custom-room.test.ts` (sorteado, híbrido até a revisão, Meu Álbum com Álbuns diferentes, Escolher do Álbum com conferência, queda sem enviar, queda na configuração), `client/src/contexts/album-pick.test.ts`, `shared/game/seatRules.test.ts`.

## Sorteio de N nas listas (2026-11-20, a pedido)
- **Onde:** Características (liberadas), Países, Clubes, Formações e Técnicos. Cada lista tem "Ou sorteie quantos entram": um contador (− N +) e o botão **Sortear**, que troca a seleção inteira por N itens ao acaso. Dá para sortear de novo até gostar.
- **Limites:** o contador respeita o mínimo de uma opção nas listas obrigatórias e o total da lista. Em países e clubes o sorteio tenta de novo (até 30 vezes) se o pool ficar pequeno demais para jogar, e se não achar mostra o aviso de sempre da mesa.
- **Onde não faz sentido:** raridades (só 5 opções, ficam como chips), níveis dos projetos do clube e os números (já têm o Sortear geral do modelo).
- **Código:** `drawSubset` em `shared/game/ruleset/surprise.ts` (sem repetir, na ordem da lista, testado em `ruleset.test.ts`) e `DrawControl` em `RuleControls.tsx` (também dentro de `FilterPicker`). Só interface: o sorteio vira a seleção normal, então nada muda no servidor, nos modelos salvos nem no código de compartilhamento. Custo no D1: zero.
- **Marcados no topo:** em todas essas listas (e nas formações e técnicos) os itens liberados sobem para o início, cada grupo na ordem original (`selectedFirst` em `RuleControls.tsx`), então o resultado de um sorteio é visto sem rolar.
- **Animação do sorteio (aprovada e ligada em 2026-11-20):** `ListDrawOverlay` (tela cheia) mostra o tambor de `components/motion/ListDraw.tsx`, na mesma linguagem do País sorteado: gira passando pela lista inteira (nunca parece que só existem os itens da tela), freia no sorteado, que cai numa bandeja. **Todo sorteado tem o seu giro**: o primeiro é o mais longo, os 2º e 3º um pouco menores e do 4º em diante bem rápidos, para listas grandes não demorarem demais. A bandeja é uma grade que cresce com N (cartões grandes até 4, médios até 12, menores depois). **Um toque pula só o giro atual** (o sorteado dele já entra na bandeja) e vai para o próximo. "Pular tudo", Enter, Esc ou Espaço terminam e aplicam na hora. Cada cartão tem a arte numa área própria e a legenda numa linha própria (a arte alta, como o campinho das formações, usa `artScale: 1`). No fim, a bandeja desliza para o centro da tela e cresce ("Liberados N de total"). Depois a seleção da lista é trocada e os liberados já estão no topo. Movimento reduzido aplica direto, sem tambor. A prévia segue em `#animacoes?s=sorteio-lista`.

## Filosofia de jogo nas regras (2026-11-20, a pedido)
- **Campos (em `build`, opcionais nos modelos antigos):** `philosophy` (liga ou desliga, padrão ligada), `philosophyMatchPoints` (0 a 10, padrão 1) e `philosophyWinPoints` (0 a 20, padrão 2). A vitória vale `win` no lugar de `match`, não soma, como no padrão (1 por partida, 2 por vitória). O ajuste ao tamanho do formato (`philosophyScaleFor`) continua valendo por cima.
- **Desligada:** a faixa da filosofia some do card do técnico e do relatório, o servidor e o solo recusam comprar e resetar a árvore (`unlockMasteryNode` e `resetMastery` em `seatRules.ts`, com `ctx.rules`), e a partida não rende pontos (`philosophyRule` 0 e 0 no time). Habilidade e Assinatura do Prime do técnico continuam.
- **Como chega ao motor:** `philosophyRuleFor(rules)` grava `philosophyRule` no time quando a competição começa (solo no `reducer.ts`, online no `handlers.ts`), e `applyPostMatchCardProgress` lê dele. Sem regras (jogo oficial) o campo não existe e vale `PHILOSOPHY_POINTS`.
- **Validação:** tipo e faixa são erros. Avisos: 0 e 0 com a filosofia ligada (ninguém compra nada) e vitória valendo menos que partida.
- **Créditos por partida** (Vitória, Empate, Derrota) já eram configuráveis na mesa Economia e não mudaram.
- **Editor:** mesa Montagem, depois da lista de técnicos: "Filosofia de jogo dos técnicos" e os dois contadores. Resumo e código de compartilhamento já levam os campos.
- **Custo no D1:** zero (só regra).

## Táticas e técnico Prime nas regras (2026-11-21, a pedido)
- **Táticas liberadas (`build.tactics`, mínimo 1, padrão as 6):** valem para a tática do time (Meu Time, revisão do elenco, liga e mata-mata) e para as trocas do **plano da partida** (os gatilhos usam os mesmos ids). Bloqueada, a tática some das escolhas, `seatRules.setPlayStyle` e `setMatchPlan` recusam (solo e servidor) e o servidor também confere em `submit_squad_review`. Quem já estiver numa tática que deixou de valer pode ficar nela, como nas formações. A tática inicial é o Equilíbrio se liberado, senão a primeira liberada (`defaultTacticFor`, aplicada ao escolher as regras no solo e ao começar o draft na sala). Os bots também usam as táticas liberadas. Mesma lista com busca de N: sorteio com tambor e marcados no topo.
- **Técnico Prime (`build.coachPrime`, padrão ligado):** desligado, `evolveCoachPrime` recusa e o botão de evoluir some no Meu Time. Quem já fosse Prime por outro caminho não existe (só essa compra cria Prime).
- **Por técnico:** descartado a pedido do usuário. Limites de formação e tática continuam valendo para todos.
- **Validação:** `tactics` com tipo e mínimo como as formações, `coachPrime` booleano, ambos opcionais nos modelos antigos. Resumo (linhas Táticas e Técnico Prime), código de compartilhamento e "alterado" já levam os campos. Custo no D1: zero.

## Escudos do time nas regras (2026-11-21, a pedido)
- **Campos (`build`, opcionais nos modelos antigos):** `crestMode` (`all` padrão, `pool`, `chosen`) e `crests` (lista, vale só em `chosen`, mínimo 1, guardada mesmo em outros modos).
- **Seguir o pool (`pool`):** os escudos de clubes que combinam com a mesa Jogadores: os clubes escolhidos e os países escolhidos valem **juntos** (o clube precisa ser de um dos países), e sem filtro de clubes e países vale tudo (`poolCrestIds` em `shared/game/ruleset/crestRules.ts`, o país do clube vem de `countryIdForClub`, "Estados Unidos" é o único nome de país que muda). Se nenhum escudo combina, aparece um aviso e todos ficam liberados.
- **Escolher (`chosen`):** lista com busca e o sorteio de N com tambor (mínimo 1, `FilterPicker` com `drawMin`).
- **Onde vale:** tela de escolha do escudo (celular e PC), `SET_CREST` no solo e `submit_setup` no servidor. Quando há limite, as seleções (escudos de evento) ficam de fora. "Sem escudo" (iniciais) sempre vale. O escudo é só visual e os bots não mudam.
- **Resumo:** linha "Escudos do time" e, quando há limite, uma linha em `describeRuleSet`. Custo no D1: zero.

## Auditoria do resumo das regras (2026-11-21)
- Conferido contra todos os campos do editor. Faltavam e entraram: **Grupos** e **Rodadas dos grupos** (Grupos + mata-mata), **Rodadas da liga** e **Playoff** (Liga + mata-mata) e **Ofertas até** (a última rodada ou fase com recrutamento). Já cobertos: formato, times, jogos, turnos, mata-mata, créditos e palpites, preço e venda, projetos, lesões, cartões, suspensões, prorrogação, características, pool (origem, notas, raridades, países, clubes), montagem (método, cartas, vetos, estilo, teto, reservas, banco, formações, técnicos, escudos, táticas, Prime, filosofia e pontos) e bots.
- Teste novo (`o resumo das regras mostra tudo que o editor deixa mudar`) garante que cada linha existe, está "igual ao padrão" no padrão e vira "alterada" quando a regra muda.


## Revisão geral e polimento (2026-11-21, a pedido)
- **Resumo único:** `RulesSummary.tsx` (`RuleSectionList` e `IssueNotices`) alimenta o dock do celular, a coluna do PC, o modal "Regras da sala" e o histórico. Antes o PC mostrava linhas soltas e o celular as seções com o que mudou em dourado. O modal da sala no celular não tinha resumo nem lista de erros e agora tem o dock no rodapé. Botão "Padrão" virou "Regras oficiais".
- **Interface:** barra de ações do editor cabe em 360 px (três botões), níveis dos projetos empilhados no celular (alvos de 44 px), interruptor com área de toque de 44 px e foco visível, faixa "de X a Y" em todo campo numérico, tokens do design system no lugar de cores e raios locais, `Input` do sistema nas buscas, botões de ação sem ícone (Voltar, Voltar ao padrão), z-index do sorteio no token `--ui-z-takeover`.
- **Escolher do Álbum:** os chips Posição natural e 2ª posição não filtravam sem busca (bug), agora filtram. Estado de carregamento do Álbum, botão de tirar carta de 44 px, rótulos "Completar vagas" e "Confirmar elenco".
- **Histórico e lista de modelos:** erro de rede não mostra mais o vazio falso (tem "Tentar de novo"), apagar modelo avisa se falhar, sala que demora a abrir avisa.
- **Regras:** a contratação emergencial (prata ou bronze grátis) respeita país, clube e nota do pool, e se nada passa oferece a lista completa para a rodada nunca travar (`emergencyCardFilter`, solo e sala). A chave do cache de viabilidade do pool inclui as reservas. Formato com classificados ou rodadas incoerentes (código de compartilhamento adulterado) volta coerente por `reshapeFormat` dentro de `validateRuleSet`. No modo Sorteado o editor passa a mostrar estilo das opções, que o motor lê.
- **Custo no D1:** nenhum novo. Testes: grupo "robustez: contratação emergencial, cache e formato adulterado" em `ruleset.test.ts`.
- **Conferido e sem vazamento para a conta:** solo e sala só gravam `user_rule_models` e `custom_competition_history`.
- **Créditos configuráveis (2026-12-02):** o editor permite definir créditos por gol, saldo positivo e jogo sem sofrer gol, além de ligar ou desligar créditos no mata-mata. Os limites são validados no solo e na sala.
- **Conhecidas e deixadas assim:** histórico sem teto por conta (igual ao padrão, cerca de 14 KB por competição), limite de 20 modelos não atômico (só estoura com dois salvamentos simultâneos), normalização da sala restaurada no servidor.

**2026-12-02:** o teto da soma de notas e o modelo Orçamento foram removidos. Modelos antigos carregam com esse campo desativado. O fallback do draft continua podendo recorrer ao catálogo quando o pool não oferece opções.

## Acompanhar todas as partidas (2026-12-07, pedido do usuário)

Regra `match.watchAllMatches` (mesa Partida, desligada por padrão, fora da Sobrevivência). Você não entra na sua partida: **na própria tela da rodada, nos cards de sempre** (liga, grupos, pontos corridos e mata-mata), cada jogo corre o relógio, sobe o placar e abre os lances (gols, cartões e lesões, o bloco do "Ver detalhes", `MatchEventsSummary`). Decisão do usuário: não existe tela separada, e o nome é este mesmo.

- **Como funciona:** `state.liveRound = { at }` marca quando a rodada (ou perna) começou a correr. `useLiveRound` (`pages/league/liveRound.tsx`, chamado por `useLeagueHub` e exposto como `hub.live`) calcula minuto e cobranças de pênalti a partir de `at`, então sobrevive a trocar de aba e a recarregar. Os cards usam `LiveScore` e `LiveEvents` (`FixturesTab`, `RoundHero` no celular, `KnockoutTiesTab` via `TieCard.liveScore`). No lugar dos botões, o rodapé mostra `LiveDock` (solo pode pular).
- **Quem inicia:** solo, liga: `PLAY_LEAGUE_MATCH` com `liveAt` não troca de fase e simula os outros jogos na largada (`liveRoundResults`); `FINISH_LEAGUE_MATCH` grava esses mesmos placares. Mata-mata solo e todo o online: os efeitos do hub que abriam a partida (`WATCH_ONLINE_MATCH`) mandam `liveAt` e a fase fica.
- **Fim:** quando relógio e pênaltis acabam, o hub fecha como o replay fecharia (`FINISH_LEAGUE_MATCH` ou `FINISH_KNOCKOUT_MATCH`; online, antes `notifyMatchWatchedOnline`). Os cards viram os de sempre, com "Ver detalhes". O aviso de créditos online só abre nesse instante.
- **Sem spoiler:** no solo da liga a tabela só muda no fim (os jogos continuam "a jogar"). Online, `liveHides` esconde todos os jogos da rodada enquanto corre. No mata-mata a perna que corre mostra o relógio no lugar do placar. Apostas, "Assistir" e o mural de missões somem enquanto corre. Terminado, o seu jogo também ganha "ASSISTIR JOGO" (replay como espectador, `RoundHero` e cards), já que nesse modo você não o vê.
- **Prorrogação e pênaltis:** a rodada corre até a maior duração (120' com prorrogação, marcada `PRORR.`) e, quando todos os relógios acabam, as cobranças saem uma a uma (`KICK_MS`) com `PÊN. x–y`. A volta mostra o placar da perna, não o agregado, que aparece no fim.
- **Velocidade:** um minuto a cada `matchClockTickMs(clockSeconds)`, sem pausa nos lances.
- **Não convive com o intervalo tático:** ligar uma regra desliga a outra no editor e `validateRuleSet` descarta `halftimePause` se as duas chegarem ligadas.
- **Fica como antes:** quem folga ou foi eliminado segue na tela com o botão Assistir, e o replay da Sobrevivência não muda.
- **Custo no D1:** nenhum novo, é só apresentação. Testes: `ruleset.test.ts` (validação, código) e `watch-all-matches.test.ts` (o fim grava os jogos mostrados, a partida ao vivo fica na fase).
