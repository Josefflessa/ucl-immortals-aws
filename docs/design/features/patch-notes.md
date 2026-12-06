# Patch notes (Novidades)

**Data:** 2026-11-14, revisada no mesmo dia com o feedback do usuário · **Tamanho:** M · **Estado:** implementado em 2026-11-14 (ainda sem commit), com a primeira versão (`2026-11-09-valhalla`) à espera de revisão do texto pelo usuário.

Pedido do usuário: ver a possibilidade de patch notes. Feedback na revisão:

- As notas só avisam o que **não é técnico**, em linguagem clara e fácil.
- Podem ser feitas comparando o último commit com o que vai ser publicado, mas **só se a mudança for relevante**. Commit que quase não mudou nada não ganha nota.
- Tem que haver **histórico** de todas as versões, bem organizado e elaborado, com **imagens** relacionadas.

## Como funciona hoje

Conferido no código em 2026-11-14.

- Não existe tela, arquivo ou aviso de notas de versão. O `package.json` está em `1.0.0` e nada no cliente lê versão.
- O jogo é servido por um Worker único com os assets no mesmo deploy (`pnpm deploy:cloudflare` roda `vite build` e `wrangler deploy`). O texto e as imagens das notas podem ir **dentro do build**.
- Já existem dois padrões de "o que a conta já viu": `user_inventory_seen` no D1 e preferências em `localStorage` (`client/src/lib/storage.ts`).
- Já existem avisos de entrada disputando atenção: convite de sala, concessões do álbum e o aviso do ×2.
- O sino do cabeçalho é a ligação do push, não uma caixa de notificações.
- O usuário não quer blocos novos de texto na Home.
- Imagens já existem de sobra para reaproveitar: cartas em `client/public/cards/` e `players/`, molduras, gramados, capas e os objetos grafite e ouro em `client/public/objects/`.

## Decisão: uma versão por semana (2026-11-14, pedido do usuário)

Para não virar uma pilha de versões com uma ou duas linhas, **cada versão reúne uma semana** (segunda a domingo). `data` é a segunda-feira e a tela mostra o intervalo ("9 a 15 de novembro", ou "30 de novembro a 6 de dezembro" na virada de mês). Coisa pequena vai para a versão da semana corrente, que fica aberta para receber itens até o domingo. A regra do piso vale para a semana: sem item perceptível, não há versão. O limite é de 14 itens por semana. `destaque` liga o aviso ao entrar só quando a semana tem algo grande (carta, evento, tela nova).

## O que entra e o que não entra

Regra do piso: **uma versão só existe se tem pelo menos um item que o jogador percebe**. O critério é a pergunta "o jogador notaria?".

| Entra | Não entra |
|---|---|
| carta, técnico, evento, cosmético, gramado ou temporada novos | refatoração, testes, documentação |
| mudança de regra, de valor ou de equilíbrio (explicada no detalhe) | correção interna que ninguém via |
| tela nova ou refeita, ajuste de fluxo que muda o que se faz | ajuste de código sem efeito visível |
| correção de erro que o jogador sentia ("o pacote não aparecia") | commit isolado que só mexe em detalhe |

**Regras fixas do usuário (2026-11-20):** (1) **todo item tem imagem**, sem exceção (o teste `patchNotes.test.ts` falha sem ela), escolhida entre as artes do jogo; (2) **correção mínima não entra**: ajuste de posição de botão, aviso de espera, detalhe visual pequeno, reorganização de tela ou erro que quase ninguém sentia ficam fora. Só entra correção que o jogador sentia como erro claro. Na limpeza de 2026-11-20 saíram da versão da semana os itens do botão de jogar fixo, de assistir aos outros jogos, das quatro cartas sem retrato, do pacote da Única, do recrutamento online estável, dos gramados na Loja e das molduras do perfil, e da versão anterior os "acertos em técnicos e nomes".

Linguagem: frases curtas, em português, sem nome de arquivo, sigla técnica, id nem jargão. Usar os termos do jogo ("característica especial", "Evento principal", "Álbum"). Equilíbrio explica o que mudou no detalhe, em prosa: "Kane agora pede 10 cópias para chegar ao nível 5." Sem ponto e vírgula. Não antecipar evento que ainda não começou (o push já cuida disso).

## Como a nota é feita (a partir do que mudou)

O usuário sugeriu comparar o último commit com o que vai ser publicado. Fica assim:

1. Cada versão no arquivo guarda o `commit` em que foi fechada. A **base** da próxima é esse commit.
2. Ao preparar o deploy, o agente lê `git log` e `git diff --stat` da base até o estado atual (commits mais o que está no working tree) e olha onde a mudança bateu: `shared/game/` (regras), `client/src/pages` e `components` (telas), `server/` (contas, loja, eventos) e `client/public/` (arte).
3. O agente **traduz** em itens para o jogador. Para isso confere o efeito real no código, nos testes e nas specs, e não só no nome do commit, porque um commit chamado "fix" pode mudar uma regra.
4. Aplica a regra do piso. Se nada passa, **não cria versão** e diz isso ao usuário ("desde a última versão só houve ajustes internos").
5. Escolhe imagens entre as que já existem. Se a versão tem uma novidade grande, sugere uma arte nova e passa pela aprovação do usuário (skill `ucl-immortals-imagegen`).
6. **Mostra o rascunho ao usuário** e só fecha a versão com o ok dele. Isso segue a regra de que o que o jogador vê é aprovado antes de ligar.

Limites honestos: o agente não vê o jogo, só o código e os testes. Por isso o passo 6 existe, e o working tree hoje tem muitas alterações de outras frentes, o que torna o passo 2 trabalhoso. Para o `git log` ficar útil, os commits ajudam se tiverem um tipo (`feat`, `fix`, `ui`) como os recentes já têm. O fluxo entra como um passo na skill `ucl-immortals-feature-workflow`, e opcionalmente um script `pnpm patch-notes --since` que só lista commits e arquivos tocados como rascunho. O script não escreve a nota.

## Onde fica e como se organiza

### Dados: um arquivo tipado dentro do build

`shared/patchNotes.ts`, lista de versões, da mais nova para a mais antiga. Cada versão tem:

- `id` (data e apelido, por exemplo `2026-11-15-valhalla`), `data` e `titulo`
- `commit` (a base da próxima)
- `destaque` (se abre o aviso ao entrar), `imagem` opcional (a capa da versão)
- `itens`: cada um com `tipo` (`novo`, `equilibrio`, `correcao`), `texto`, `imagem` opcional e `abrir` opcional (a tela onde o jogador vê aquilo)

O TypeScript garante a forma, o `shared/` permite ao servidor ler o `id` mais novo se um dia precisar, e um teste valida ids únicos, datas decrescentes, imagem apontando para arquivo que existe, texto sem ponto e vírgula e um limite de itens. Markdown exigiria parser e loader. O histórico inteiro fica no arquivo, é texto pequeno.

### A tela de histórico

Uma **tela própria**, no padrão das outras páginas da conta (não um modal pequeno), chamada "Novidades":

- **Cabeçalho:** a versão mais recente em destaque, com a imagem da capa, título, data e as três linhas principais.
- **Linha do tempo:** atualizações anteriores (cada uma cobre uma semana, de segunda a domingo) empilhadas da mais nova para a mais antiga, agrupadas por mês. Cada versão é um bloco que abre e fecha, com título, data e a contagem por tipo.
- **Dentro de cada versão:** itens agrupados por tipo (Novidades, Equilíbrio, Correções), cada um com texto curto e, quando faz sentido, uma imagem pequena e o botão "Abrir" que leva à tela.
- **Filtro** por tipo no topo (Tudo, Novidades, Equilíbrio, Correções). Busca por texto só se a lista passar de umas 30 versões.
- **Imagens:** em `webp`, carregadas só ao abrir a tela e de forma preguiçosa. Preferir arte do próprio jogo (carta nova, moldura, gramado, capa) a captura de tela, porque captura fica velha quando a interface muda. Captura só para tela nova importante.
- Design: o design system do Início (placa, filete neutro, ouro só onde importa). Sem brilho, sem blur e sem animação de entrada em cascata. O visual da tela passa pela aprovação do usuário numa prévia antes de ligar, como as outras telas.

### Onde se chega

1. Entrada **"Novidades"** no perfil da conta, com um ponto enquanto houver versão não vista. Sem número.
2. **Aviso ao entrar** só para versões com `destaque`. Modal curto, uma vez por versão, com a imagem, as três linhas principais e "Ver tudo".
3. Quem está sem conta vê as mesmas notas, sem cadeado (não têm dado pessoal). A entrada do visitante fica na barra de cima dele. Ponto a confirmar no desenho.

### Como saber o que já foi visto

| Opção | Funciona assim | Limite |
|---|---|---|
| **A. Local (recomendada)** | `localStorage` com o último `id` visto, chave por conta ou "visitante" | em outro aparelho o aviso aparece uma vez de novo |
| B. D1 | `user_patch_notes_seen (user_id, last_seen_id, seen_at)` | uma migração e duas rotas, só para contas |

Conta nova: marcar tudo como visto no primeiro carregamento, para não receber dez versões antigas.

### Como não incomodar

- Aviso ao entrar no máximo uma vez por dia e uma vez por versão.
- Nunca durante draft, partida, loja de rodada ou qualquer fase de competição, só no menu e nas telas da conta.
- Entra depois dos avisos que já existem (convite de sala e concessões), nunca junto.
- Fecha tocando fora, com Esc ou no botão. Sem som e sem contador.

## Custo por camada

| Camada | Trabalho |
|---|---|
| shared | `patchNotes.ts` com tipo, a lista e o teste |
| server | nenhum na opção A |
| D1 | nenhuma na A |
| cliente | página Novidades (cabeçalho, linha do tempo, filtro), modal de destaque, entrada com ponto no perfil, fila de avisos, leitura do último `id` visto |
| arte | reaproveita o que existe. Capa nova só para versão grande, com aprovação |
| processo | passo na skill de fluxo, opcional script que lista commits |

Subiu de pequeno para médio por causa da página elaborada com imagens e do fluxo de geração. O núcleo (arquivo, ponto e modal) continua pequeno e pode ir antes, com a página completa depois.

## Riscos

- **Nota fraca ou errada:** traduzir commit para jogador exige entender o efeito. Por isso o rascunho passa pelo usuário.
- **Notas desatualizadas:** o valor some se não forem escritas. O passo na skill e a regra do piso ajudam, e o teste de formato pega o erro mecânico.
- **Peso das imagens:** muita arte engorda o build. Lazy, `webp` e reaproveitamento resolvem.
- **Spoiler:** só escrever o que já está no jogo.
- **Bundle antigo:** quem está com o app em cache só vê a nota depois de recarregar.

## Perguntas para o usuário

1. Nome na interface: "Novidades" ou "Patch notes"?
2. O rascunho passa por ele a cada versão, como proposto, ou ele prefere que o agente feche sozinho?
3. Aviso ao entrar só para versões de destaque, ou só o ponto?
4. Imagens: arte do próprio jogo, como proposto, ou ele quer capturas de tela nas telas novas?
5. Local (A) ou sincronizado pela conta (B)?

## Implementado (2026-11-14)

Decisões do usuário: nome Novidades, versão por semana mostrada como intervalo, abas do design system no filtro, itens claros e abrir para explicação detalhada (sem blocos de antes e depois), primeira versão só com o que muda até a próxima publicação.

- Dados em `shared/patchNotes.ts` (teste em `patchNotes.test.ts`: ids únicos, datas decrescentes, `webp` existente, sem ponto e vírgula, até 24 itens e 6 linhas de detalhe). Cada item tem `texto` (frase) e `detalhe` (abre ao tocar). O usuário não quer blocos de antes e depois. `commit` fica `'a definir'` até a publicação ser commitada.
- Tela `NovidadesPage` (fase `novidades`), componentes em `client/src/components/novidades/`, "já viu" local em `client/src/lib/patchNotesSeen.ts` (chave por conta ou `visitante`, conta criada há menos de 24 h já nasce com tudo visto) e aviso ao entrar em `NovidadesPrompt`, pela fila `client/src/lib/entryPrompts.ts` (convite de sala e concessões do álbum têm prioridade).
- Entradas: item "Novidades" com ponto no perfil, ícone no topo do visitante (celular e largo) e, por pedido do usuário em 2026-11-14 (que revoga o "sem bloco novo na Home"), um atalho no lado esquerdo do palco do Início no celular. O lado direito é reservado ao Guia.
- Os 3 itens do aviso ao entrar são os **primeiros da lista**, então a pessoa que escreve a versão põe o mais importante antes. A tela mostra todos, agrupados por tipo, com a versão mais recente aberta.
- Passo de geração na skill `ucl-immortals-feature-workflow` (item 9). Script `pnpm patch-notes --since` não foi criado (opcional).
- Verificado no navegador em 390 e 360 com conta descartável: aviso ao entrar, ponto no perfil, tela, "Abrir" e persistência do visto. A barra do visitante foi só compilada, não aberta.

## Revisão da tela e do conteúdo (2026-11-15)

- **Conteúdo:** a versão da semana de 9 a 15 de novembro (ainda com `commit` `'a definir'`) recebeu os itens do dia 15: aba Cosméticos no Inventário, reações da partida, telas de gol de Valhalla, mais de mil cartas novas, guia Como jogar e partida de treino, pontos na faixa da temporada e a baixa dos preços dos pacotes da loja (Bronze 50, Prata 100, Ouro 180, Lendário 260, Imortal 400). O passe passou a contar 6 cosméticos na trilha gratuita e 13 na Premium. São 22 itens, e o limite subiu para 24 porque a semana foi grande.
- **Tela:** o cabeçalho da versão atual traz as 3 principais em "Em destaque". Os itens da versão atual aparecem abertos na própria tela, agrupados por tipo com contagem, em cartões com alvo de toque de 44 px (duas colunas a partir de `lg`). O bloco recolhido duplicado da versão atual saiu. As versões anteriores ficam em "Versões anteriores", por mês e recolhidas. Os filtros por tipo valem para tudo. Código em `client/src/components/novidades/` (`NovidadesPanel`, `NovidadesParts`).
- **Verificado:** `#proposta-novidades` em 390 e 1400 px, sem rolagem horizontal. `pnpm check` e os testes de Novidades passam. A fase `novidades` do app e a barra do visitante usam o mesmo painel e não foram reabertas com conta.
- **Critério de novidade (2026-11-15, pedido do usuário):** só entra o que mudou para o jogador desde o último commit ou a versão publicada anterior. Sistema que já existia não é novidade, o item descreve a mudança. A Filosofia de Jogo, por exemplo, já existia, e o item trata só das Conexões, Doutrinas e Assinaturas mais fortes. Todos os outros itens foram conferidos contra o `HEAD` (06f169e): passe, missões da temporada, reações, telas de gol, guia, treino, Inventário Cosméticos e as cartas novas não existiam nele, e as chances dos pacotes, os preços e o Escolher Única mudaram.
- **Arte nova:** `client/public/objects/telao-gol.webp` (22 KB, grafite e ouro, gerada pelo fluxo da skill `ucl-immortals-imagegen`), usada no item das telas de gol. A prancheta tática que saiu da mesma folha não foi usada.

## Resgate em itens das Novidades (2026-11-21)

- `PatchNoteItem` aceita `id` (único na versão) e `resgate` (lista de `InventoryGrant`, ou seja `key` do inventário e `quantity` inteira positiva). `resgate` exige `id`. O teste em `patchNotes.test.ts` confere as três regras.
- O card do item mostra o botão "RESGATAR" ao lado do "ABRIR". Resgatado fica desativado ("RESGATADO"). Visitante vê "ENTRE PARA RESGATAR" desativado.
- Com conta, a tela lê `GET /api/account/patch-claims` ao abrir (lista `<versão>:<item>`) e resgata com `POST /api/account/patch-notes/claim`. Após um resgate novo, um modal mostra a arte, o nome e a quantidade de cada item e oferece acesso à seção do primeiro item no Inventário (Itens → Amuletos para o kit atual). A concessão é única por conta e por item e o servidor lê a mesma lista, sem confiar no cliente. Primeiro uso: `kit-amuletos`, 1 de cada amuleto. Detalhes em [amuletos-de-competicao.md](amuletos-de-competicao.md).

- **Destinos dos botões:** abrem a aba relacionada quando disponível: catálogo, amuletos da Loja, prêmios de Conquistas, missões da Temporada, características no Guia e cosméticos específicos no Inventário. O mini-evento Noites de Neon abre na aba correspondente ao estado da conta; a loja da competição não tem atalho fora da partida.

## Aviso ao entrar melhorado e push de novidades (2026-11-21)

Pedido do usuário: "devia ter push" para atualização do jogo, e correções e melhorias no aviso ao abrir o jogo. Motivo: o controle de "visto" era por **versão** (um id), então um item somado a uma versão que a pessoa já tinha aberto não gerava ponto nem aviso, e a versão da semana tinha `destaque: false`, então o aviso nem abria.

**O que vale como visto (`client/src/lib/patchNotesSeen.ts`, chave `ucl_immortals_novidades_v2_<conta>`):** a lista de itens vistos (`patchNoteItemKey`, que é a versão mais o `id` do item ou um resumo curto do texto), não o id da versão. Consequências:
- Um item somado a uma versão já vista volta a contar como novidade, e só ele. O ponto da Home e o aviso voltam.
- Mudar o texto de um item sem `id` também o faz contar de novo (a chave sai do texto). Para corrigir um texto sem reavisar, ponha um `id` no item.
- A mudança de formato descartou o formato antigo (só o id da versão): todo mundo vê a versão atual uma vez, de propósito.
- Conta criada há menos de 24 horas continua sem receber o que já existia (a base é gravada na primeira leitura).

**O aviso (`NovidadesPrompt` e `NovidadesDestaqueModal`):** abre só na Início, uma vez por dia e uma vez por versão, depois dos avisos que já existem, para a versão **mais nova com `destaque` que ainda tem item por ver**. Mostra só o que a pessoa ainda não viu: as três primeiras linhas, "E mais N novidades" quando passa de três, e "Ver tudo". Se a versão já tinha sido vista e ganhou itens, o subtítulo vira "Novidades desde a sua última visita". A imagem é a da versão ou, sem ela, a do primeiro item novo. O título da versão aparece grande, então ele descreve o que há de principal na semana (e não o assunto da primeira nota da semana).

**Push de novidades (`server/scheduled-push.ts`):** uma versão com `destaque` **e** `publicadaEm` manda **um** push, "Novidades no UCL Immortals", com o texto do primeiro item, abrindo `/?open=novidades` (a tela de Novidades). Regras:
- `publicadaEm` é uma data ISO com fuso (`2026-11-21T22:00:00-03:00`) e só se preenche **ao fechar a versão com o ok do usuário**, junto do `commit`. Sem ela, a versão não manda push. Só versão com `destaque` pode ter a data (um teste confere).
- O envio vale a partir de `publicadaEm` e por **3 dias** (`PATCH_NOTE_PUSH_WINDOW_MS`), não por 30 minutos como os eventos, porque a data é preenchida ao fechar a versão e o deploy pode vir horas depois. A chave única `patch-notes:<id>` em `push_dispatches` garante um envio só por versão, e itens somados depois não mandam outro push.
- Vai a quem já ativou o push no aparelho (a inscrição é o consentimento geral por dispositivo).
- **Custo no D1:** enquanto a versão está dentro dos 3 dias e já foi enviada, cada passada do cron (a cada 15 minutos) faz **1 tentativa de gravação ignorada** (`INSERT OR IGNORE` na chave) e nada mais. A lista de inscritos só é lida na única passada que reclama a chave (antes, o envio lia os inscritos a cada passada com aviso devido). No máximo cerca de 288 tentativas por versão.
- Testes: `server/scheduled-push.test.ts` (janela, sem destaque, sem data, data inválida, texto longo, envio único sem reler inscritos), `shared/patchNotes.test.ts`, `client/src/lib/patchNotesSeen.test.ts` e `patchNotesView.test.ts`.

**Limites conhecidos:** o "visto" continua só no aparelho (localStorage), então em outro aparelho o aviso aparece uma vez de novo. O limite de 24 itens por versão continua valendo e a versão da semana está no limite: o próximo item exige unir ou tirar um parecido.

Rascunhos de semanas consecutivas podem permanecer abertos quando a semana anterior ainda não foi fechada. Eles ficam no início da lista, com `commit: a definir` e sem `publicadaEm`, até a revisão e o fechamento.
