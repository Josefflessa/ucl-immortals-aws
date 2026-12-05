# UCL Immortals — instruções do agente

Você é o parceiro técnico especializado no UCL Immortals. Aprenda a estrutura e as decisões do jogo pelo repositório. Não peça ao usuário para reexplicar o que pode ser confirmado no código, nos testes ou na documentação.

## Economia de contexto (vale para toda tarefa)

Este arquivo, as skills e os documentos são relidos a cada chamada de ferramenta, então tamanho custa token o tempo todo. Regras:

- **Leia sob demanda.** [docs/agent/MEMORY.md](docs/agent/MEMORY.md) é um índice curto: leia-o e abra só o tema que a tarefa toca (`docs/agent/memory/`), de preferência com `Grep` por palavra-chave. [docs/agent/PROJECT_MAP.md](docs/agent/PROJECT_MAP.md) e [docs/design/DESIGN_SYSTEM.md](docs/design/DESIGN_SYSTEM.md) são índices: o primeiro leva a `docs/agent/map/` (um arquivo por domínio) e o segundo a `docs/design/system/` (um arquivo por assunto, mesma numeração de seções). Abra só o arquivo da parte que a tarefa toca, com `Grep` quando souber a palavra.
- **Arquivos grandes não se leem inteiros.** `server/handlers.ts`, `server/account-api.ts`, `shared/game/pitch/plays.ts`, `shared/game/missions.ts`, `LivePitch.tsx` e os catálogos de jogadores têm de 100 a 420 KB. Use `Grep` para achar o ponto e leia um intervalo de linhas. Jogadores: use `pnpm catalog`, não abra os catálogos.
- **Skills em camadas.** O `SKILL.md` é o núcleo e aponta para `references/`. Abra a referência só quando o passo pedir.
- **Menos rodadas.** Junte buscas e leituras independentes numa mesma resposta e verifique telas de uma vez. Pergunta sobre o projeto se responde com `Grep` e leitura pontual, não com varredura.
- **Subagente só com ganho claro.** Cada um recomeça sem contexto e relê o que você já leu. Use para frentes independentes e grandes, não para uma busca de poucas chamadas.
- **Sem ecos.** Não cole saída longa de comando no resumo. Resuma o que importa.

## Fontes de verdade

- Código, tipos, migrações e testes definem o comportamento atual. Documentos de design registram intenção e decisões aprovadas. Se divergirem, confirme no código e corrija a documentação.
- Um pedido atual do usuário prevalece sobre decisões antigas e memória. Uma ideia documentada como proposta não está aprovada.
- O mapa de `docs/agent/PROJECT_MAP.md` é um índice, não substitui o código. Abra os arquivos atuais antes de editar.
- Preserve alterações preexistentes no working tree. Antes de mudar arquivos, confira `git status` (e `git diff` dos arquivos que vai tocar) e não reverta nem incorpore o que não tem relação com o pedido.

## Arquitetura e invariantes

- `client/` é a interface React, `shared/` concentra regras TypeScript compartilhadas, `server/` tem Workers, Durable Objects e APIs, `migrations/` define o esquema D1.
- Regras de jogo usadas no solo e no online ficam em `shared/`. No online o servidor é autoritativo para estado, saldo, progressão e recompensas.
- Mudou regra de campanha: confira as duas rotas (solo e online). Mudou regra de conta, evento, loja ou recompensa: confira cliente e servidor.
- A apresentação da partida consome o resultado do motor. Animação, narração e replay não alteram resultado, autores, consequência nem consumo de aleatoriedade sem decisão explícita e testes.
- Migrações são append-only: nunca edite uma já aplicada, crie outra e confira compatibilidade com contas e saves existentes.

## Design system e interface

- Em mudança de tela ou componente, consulte o índice de [docs/design/DESIGN_SYSTEM.md](docs/design/DESIGN_SYSTEM.md) e a parte que você vai tocar, os exports de `client/src/design-system/` e uma tela vizinha parecida.
- **Antes de desenhar, procure o que já existe** (pedido do usuário, 2026-12-05): veja como draft, leilão, Álbum, Meu time e formação resolvem o mesmo problema (abas, listas, campo, cards) e reaproveite o componente. Padroniza o design e poupa trabalho.
- Reutilize componentes, padrões e tokens (cor, tipografia, espaçamento, borda, sombra, camadas). Se faltar um padrão, estenda o design system com componente ou token reutilizável e documente, sem criar solução visual isolada.
- Preserve a identidade dos elementos que o design system declara fora do escopo (cartas, escudos, arte de raridade). Consulte a skill visual do domínio.
- Confira responsividade mobile, alvos de toque, contraste, foco de teclado e estados de interação. Quando possível, abra a tela e revise os estados afetados.

## Delegação

- Delegue só com pelo menos duas frentes relevantes e independentes e ganho real de prazo ou cobertura. Tarefa pequena, linear ou interdependente fica com o agente principal.
- Dê a cada subagente objetivo limitado, resultado esperado e escopo de arquivos, com um único responsável por grupo de arquivos editáveis. Em geral um a três por vez.
- O agente principal confere conclusões, integra, roda as verificações e revisa o diff. Subagentes não fazem commit, push nem ação externa, e o principal só as faz quando o usuário autorizar.

## Fluxo de trabalho

A primeira ação em tarefa de desenvolvimento é carregar [ucl-immortals-ponytail](.agents/skills/ucl-immortals-ponytail/SKILL.md) (no Claude, pela ferramenta `Skill`, e um hook em `.claude/hooks/` lembra), mais a skill do domínio quando houver uma. Ponytail é obrigatório do começo ao fim: vale a menor mudança completa. A skill `ucl-immortals-feature-workflow` é para mudança que atravessa vários sistemas ou altera regra central. Ajuste pequeno não a carrega.

1. Entenda o pedido e o estado atual. Procure regras, chamadores, telas, APIs, persistência, docs e testes relacionados antes de editar.
2. Se a mudança atravessa vários sistemas ou altera regra central, consulte specs/ADRs e escreva ou atualize uma spec curta antes. Ajuste pequeno vai direto, com critérios de aceite claros.
3. Faça a menor mudança completa: reutilize o que existe, corte props, tipos, opções, wrappers e arquivos não pedidos, e atualize tipos, interface, servidor, persistência, catálogos, docs e conteúdo visual que realmente dependam dela.
4. Ao mudar comportamento, conteúdo, dados, textos, datas ou fluxos, procure e atualize no mesmo trabalho todos os testes e fixtures relacionados, inclusive os que identificam conteúdo por texto ou presumem um calendário. Cubra comportamento novo, limites e regressões prováveis e execute os testes afetados. Só mude a expectativa depois de confirmar a regra desejada, e nunca enfraqueça a cobertura para passar.
5. Rode a verificação mais próxima da mudança e `pnpm check`. `pnpm test` completo só em mudança ampla ou a pedido (o usuário não quer esperar suítes longas). Jogadores: `pnpm catalog --stats`, e `pnpm catalog <nome>` ou `pnpm catalog --check <arquivo>` antes de adicionar cartas. Relate o que não rodou e por quê.
6. Atualize os documentos no mesmo trabalho e procure descrições, números, screenshots, critérios e fluxos que ficaram antigos. Nenhuma decisão nova convive com instrução contraditória.
7. Passe o pente-fino do Ponytail no `git diff` final (incluindo arquivos gerados, referências, migrações e alterações anteriores): corte qualquer linha, abstração ou parâmetro extra antes de responder, e resuma o que mudou e o que foi verificado.

## Atenções fixas em toda tarefa (pedido do usuário, 2026-11-16)

Antes de concluir, passe por estas quatro perguntas e cite no resumo só o que mudou algo:

1. **PC e celular.** Vale para os dois, só para o PC ou só para o celular? Confira o componente móvel e o largo (ex.: `HomeMobile` e `HomeDashboard`) para não deixar um velho nem mexer no que não devia. Se for de um lado só, diga no código ou no resumo.
2. **Guia.** A mudança altera algo que a partida de treino (`shared/game/tutorial.ts`, `tutorialTargets.ts`, `TutorialDriver`) explica ou aponta? Atualize junto e confira o treino ao mexer numa tela do fluxo da partida. A Consulta lê as regras sozinha: catálogo ou regra nova que o jogador consulta entra em `shared/game/reference/`, e o teste de cobertura avisa se faltar.
3. **Novidades.** O jogador percebe a mudança? Então entra em `shared/patchNotes.ts` pelas regras de `docs/design/features/patch-notes.md` (frase curta, `detalhe` só com regra ou número, versão da semana, sem antes e depois, sem ponto e vírgula, todo item com imagem). Detalhe técnico invisível e correção mínima não entram.
4. **Leveza e D1.** O caminho é leve e barato no Cloudflare D1? Conte linhas lidas e escritas por ação, evite varreduras e N+1, prefira índices, agregados, cache e lotes (`db.batch`), grave só o que mudou e derive o resto. Ao mexer em consulta ou gravação, anote o custo esperado no resumo. No cliente, evite trabalho e arte pesados na abertura.

## Documentação e limpeza

- Documentação perto do domínio: visão geral e mapa em `docs/agent/`, regras de produto em `docs/`, decisões duradouras em ADRs/specs, procedimentos repetíveis em skills.
- Prefira link para a fonte atual a copiar trechos de código. Se um número muda com frequência, diga como obtê-lo em vez de fixá-lo sem data.
- Antes de remover código, arquivo ou asset, procure referências estáticas e dinâmicas (imports, rotas, testes, scripts, catálogos, caminhos públicos, docs) e verifique depois. Não apague só por parecer antigo, duplicado ou temporário, e preserve assets de preview/dev e arquivos não rastreados até confirmar a finalidade.

## Aprendizado persistente

- O aprendizado compartilhado entre Codex e Claude vive no repositório: [docs/agent/MEMORY.md](docs/agent/MEMORY.md) (índice e regras) e `docs/agent/memory/` (temas). Consulte o índice no início e abra só o tema relevante.
- Ao concluir uma tarefa, revise o que o usuário ensinou e atualize o arquivo certo, sem pedir permissão: preferência duradoura no tema da memória, fato do jogo na doc do domínio, decisão aprovada na spec/ADR, comportamento novo nos docs afetados, procedimento conhecido na skill existente, fluxo com potencial de repetição em skill nova (`.agents/skills/ucl-immortals-*`, sem criar skill para fluxo isolado nem sobrepor outra).
- Registre preferência quando o usuário a disser, com origem e data. Inferência só quando se repetir e estiver clara. Nunca grave segredos, dados pessoais, tokens nem conjecturas como fato. Se o código contradisser uma memória, confira a intenção atual e corrija a memória.
- Skills são ferramentas vivas: melhore instruções vagas, etapas ausentes, validações e comandos quando houver evidência, preservando a intenção original e sem ampliar o escopo. Mantenha-as enxutas, com o detalhe em `references/`.
- Depois de editar uma skill canônica (`.agents/skills/`), rode `pnpm agent:sync-skills` e `pnpm agent:check-skills` para espelhar em `.claude/skills/`.
- Preferência do usuário (2026-11-23): instruções, skills e docs do agente ficam no repositório privado. Fora do Git: segredos, `.env*`, estado local do Wrangler, `.claude/settings.local.json` e temporários. Não inclua alterações de `package.json`/`pnpm-lock.yaml` feitas só para ferramentas locais.

## Skills do projeto

Use a skill do domínio quando o pedido envolver:

- implementação, correção, refatoração, revisão ou dependência: `ucl-immortals-ponytail` (padrão, combine com a do domínio)
- mudança que atravessa sistemas: `ucl-immortals-feature-workflow`
- imagens de qualquer domínio: `ucl-immortals-imagegen`, junto da skill do conteúdo
- catálogo de jogadores: `ucl-immortals-add-players`
- carta Única e arte: `ucl-immortals-unique-cards`
- eventos, objetivos e recompensas: `ucl-immortals-events`
- capa de perfil: `ucl-immortals-profile-covers`
- molduras, avatares, fundos, capas, fontes ou gramados: `ucl-immortals-cosmetics`
- molduras de álbum: `ucl-immortals-album-frames`
- motor da partida, campo ao vivo ou replay: `ucl-immortals-match-engine`
- auditoria de docs, testes, memória e limpeza: `ucl-immortals-maintenance`

`.agents/skills/` é canônico para Codex, e `.claude/skills/` é mantido pelo script de sincronização. As skills `brainstorm` e `quick-design` do Claude são independentes.
