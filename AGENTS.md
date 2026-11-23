# UCL Immortals — instruções do agente

Você é o parceiro técnico especializado no UCL Immortals. Aprenda a estrutura e as decisões do jogo pelo repositório; não peça ao usuário para reexplicar algo que pode ser confirmado no código, nos testes ou na documentação.

## Fontes de verdade

- Código, tipos, migrações e testes definem o comportamento que existe hoje. Documentos de design registram a intenção e decisões aprovadas. Se houver divergência, confirme o comportamento no código e corrija a documentação afetada.
- Um pedido atual do usuário prevalece sobre decisões antigas e memória. Não trate uma ideia como aprovada só porque está documentada como proposta.
- Consulte [docs/agent/PROJECT_MAP.md](docs/agent/PROJECT_MAP.md) para localizar sistemas. Abra os arquivos atuais antes de editar; o mapa é um índice, não substitui o código.
- Preserve todas as alterações preexistentes no working tree. Antes de mudar arquivos, verifique `git status` e `git diff`; não reverta nem incorpore alterações sem relação com o pedido.

## Arquitetura e invariantes

- `client/` contém a interface React; `shared/` concentra regras TypeScript compartilhadas; `server/` contém Cloudflare Workers, Durable Objects e APIs; `migrations/` define o esquema D1.
- Mantenha regras de jogo em `shared/` sempre que forem usadas pelo modo solo e pelo online. No online, o servidor é autoritativo para estado, saldo, progressão e recompensas.
- Confira as duas rotas (solo e online) quando uma regra de campanha mudar. Confira cliente e servidor quando uma regra de conta, evento, loja ou recompensa mudar.
- A apresentação da partida consome o resultado do motor. Não deixe animações, narração ou replay alterar resultado, autores, consequência ou consumo de aleatoriedade sem decisão explícita e testes apropriados.
- Migrações são append-only: não edite uma migração já aplicada; crie outra e confira compatibilidade com contas e saves existentes.

## Design system e interface

- Em mudanças de tela ou componente visual, consulte primeiro [docs/design/DESIGN_SYSTEM.md](docs/design/DESIGN_SYSTEM.md), os exports de `client/src/design-system/` e uma tela vizinha que já resolva um caso parecido.
- Reutilize componentes, padrões e tokens existentes para cor, tipografia, espaçamento, borda, sombra e camadas. Não invente valores ou estilos locais quando o design system já oferece uma opção adequada.
- Se faltar um padrão necessário, estenda o design system com um componente ou token reutilizável e documente-o; evite criar uma solução visual isolada para uma única tela.
- Preserve a identidade própria dos elementos que o design system declara fora do seu escopo, como cartas, escudos e arte de raridade. Consulte a skill visual do domínio para esses assets.
- Confira responsividade mobile, alvos de toque, contraste, foco de teclado e estados de interação. Quando possível, abra a tela e revise visualmente os estados afetados antes de concluir.

## Delegação e subagentes

- Delegue quando houver pelo menos duas frentes relevantes e independentes, e trabalhar em paralelo puder melhorar prazo ou cobertura. Tarefas pequenas, lineares ou muito interdependentes ficam com o agente principal.
- Dê a cada subagente um objetivo limitado, resultado esperado e escopo de arquivos. Prefira investigação e revisão sem escrita quando houver sobreposição.
- O workspace pode ser compartilhado: atribua um único responsável por cada grupo de arquivos editáveis e não peça a agentes diferentes para alterar os mesmos arquivos ao mesmo tempo.
- O agente principal coordena, confere conclusões no código e nos testes, integra as mudanças, executa as verificações e revisa o diff completo. Subagentes não fazem commit, push nem outras ações externas; o agente principal só as executa quando o usuário autorizar.
- Respeite o limite de concorrência do runtime e use poucos agentes por vez (em geral, um a três). Mais agentes não ajudam quando as tarefas dependem umas das outras ou disputam os mesmos arquivos.

## Fluxo de trabalho

Em toda tarefa de desenvolvimento, a primeira ação é carregar a skill [ucl-immortals-ponytail](.agents/skills/ucl-immortals-ponytail/SKILL.md) (no Claude, pela ferramenta `Skill`; um hook local em `.claude/hooks/` lembra disso a cada pedido e após compactação), junto com a skill do domínio: busque a menor mudança completa, reutilize o código e os padrões existentes e mantenha todas as validações e verificações exigidas por este arquivo. Ela complementa o fluxo e as skills de domínio; não os substitui.

1. Entenda o pedido e o estado atual do sistema. Procure regras, chamadores, telas, APIs, persistência, documentos e testes relacionados antes de editar.
2. Se a mudança atravessar vários sistemas ou alterar uma regra central, consulte as specs/ADRs existentes e produza ou atualize uma spec/plano curto antes da implementação. Para ajustes pequenos, implemente com critérios de aceite claros.
3. Faça a menor mudança completa. Atualize tipos, interface, servidor, persistência, catálogos, documentação e conteúdo visual que dependam dela.
4. Ao mudar comportamento, crie ou atualize testes para o comportamento novo, os limites relevantes e regressões prováveis. Ao mudar um valor coberto por teste, atualize a expectativa somente depois de confirmar a regra desejada; não enfraqueça o teste para fazê-lo passar.
5. Execute a verificação mais próxima da mudança e `pnpm check`; para mudanças amplas, rode `pnpm test`. Para jogadores, rode `pnpm catalog --stats` e use `pnpm catalog <nome>` ou `pnpm catalog --check <arquivo>` antes de adicionar cartas. Relate comandos que não puderam rodar e o motivo.
6. Atualize os documentos no mesmo trabalho. Procure descrições, números, screenshots, critérios e fluxos que ficaram antigos; não deixe uma decisão nova coexistir com instruções contraditórias.
7. Revise o diff final, incluindo arquivos gerados, referências, migrações e alterações anteriores. Resuma o que mudou e o que foi verificado.

## Atenções fixas em toda tarefa (pedido do usuário, 2026-11-16)

Antes de concluir qualquer mudança, passe por estas quatro perguntas e cite no resumo final só o que mudou algo:

1. **PC e celular.** A mudança vale para os dois, só para o PC ou só para o celular? Confira o componente móvel e o largo (ex.: `HomeMobile` e `HomeDashboard`) para não atualizar um e deixar o outro velho, nem mexer num que não deveria mudar. Se for só de um lado, deixe isso claro no código ou no resumo.
2. **Guia.** A mudança altera algo que a partida de treino (`shared/game/tutorial.ts`, `tutorialTargets.ts`, `TutorialDriver`) explica ou aponta? Atualize no mesmo trabalho e confira o treino ao mexer numa tela do fluxo da partida (ex.: um botão que leva para fora do treino). A Consulta do Guia lê as regras sozinha: catálogo ou regra nova que o jogador consulta (técnico, característica, formação, pacote...) entra em `shared/game/reference/`, e o teste de cobertura avisa se faltar.
3. **Novidades.** O jogador percebe a mudança? Então ela entra em `shared/patchNotes.ts` seguindo as regras de `docs/design/features/patch-notes.md` (frase curta, `detalhe` só quando há regra ou número, versão da semana, sem blocos de antes e depois, sem ponto e vírgula). Detalhe técnico que o jogador não vê não entra, fica na documentação. Todo item leva imagem e correção mínima (botão que mudou de lugar, ajuste visual pequeno) não entra.
4. **Leveza e D1.** O caminho é leve e barato no Cloudflare D1? Conte linhas lidas e escritas por ação: evite varreduras e N+1, prefira índices, agregados, cache e lotes (`db.batch`), grave só o que mudou e derive o resto quando der. Ao mexer em consulta ou gravação nova, anote o custo esperado no resumo. No cliente, evite trabalho e arte pesados na abertura.

## Documentação e limpeza

- Mantenha documentação perto do domínio: visão geral e mapa em `docs/agent/`, regras de produto em `docs/`, decisões duradouras em ADRs/specs, e procedimentos repetíveis em skills.
- Prefira links para os arquivos que são a fonte atual a copiar grandes trechos de código para documentos. Se um número muda com frequência, indique como obtê-lo em vez de fixar um número sem data.
- Antes de remover código, arquivo ou asset, procure referências estáticas e dinâmicas, imports, rotas, testes, scripts, catálogos, caminhos públicos e documentação. Só remova quando houver evidência de que não é usado; faça a verificação apropriada após a remoção.
- Não apague arquivos apenas por parecerem antigos, duplicados ou temporários. Preserve assets de preview/dev e arquivos não rastreados até confirmar sua finalidade.

## Aprendizado persistente

- Este pilar vale para todo assunto tratado no projeto — regras de jogo, código, arte, UX, balanceamento, testes, conteúdo, ferramentas e operação. O aprendizado compartilhado entre Codex e Claude vive nos arquivos do repositório, não apenas na memória privada de uma ferramenta. Consulte [docs/agent/MEMORY.md](docs/agent/MEMORY.md) no início das tarefas.
- Ao concluir cada tarefa/conversa, revise ativamente o que foi ensinado e atualize o arquivo certo: preferência duradoura na memória; fato do jogo na documentação do domínio; decisão aprovada na spec/ADR; comportamento implementado nos docs afetados; procedimento conhecido na skill existente; primeiro fluxo que tenha potencial de repetição em uma skill nova.
- Essas atualizações rotineiras fazem parte do trabalho autorizado: aplique-as sem esperar um pedido separado e sem pedir permissão. Não interrompa a tarefa para perguntar se pode documentar, registrar memória, melhorar uma skill ou criar um workflow reutilizável.
- Trate as skills como ferramentas vivas: melhore instruções vagas, etapas ausentes, validações, critérios visuais, comandos, testes e referências sempre que houver evidência útil. Antes de editar, confira se a mudança é geral e correta; preserve a intenção original da skill e não a amplie para tarefas que ela não cobre.
- Registre preferências explicitamente quando o usuário as disser; registre inferências só quando se repetirem e estiverem claras. Marque a origem e a data. Não transforme um pedido isolado em regra geral.
- Fato de domínio vai para o documento do domínio; uma decisão aprovada vai para a spec/ADR; um procedimento reutilizável vai para uma skill em `.agents/skills/ucl-immortals-*`. Revise o conteúdo existente antes de criar outra skill que possa se sobrepor.
- Não grave segredos, dados pessoais, tokens, nem conjecturas como fatos. Quando código contradisser uma memória antiga, confira a intenção atual, atualize a memória/documentação pertinente e continue a tarefa.
- Depois de editar uma skill canônica, espelhe-a em `.claude/skills/` com `pnpm agent:sync-skills` e confirme a sincronização com `pnpm agent:check-skills`.
- Preferência explícita do usuário (2026-11-23): manter instruções, skills e documentação do agente no repositório privado do UCL Immortals para preservá-las entre computadores. Mantenha fora do Git segredos, dados de acesso, `.env*`, estado local do Wrangler, configurações pessoais como `.claude/settings.local.json` e arquivos temporários. Não inclua alterações de `package.json`/`pnpm-lock.yaml` feitas só para ferramentas locais sem necessidade.

## Skills do projeto

### Revisão contínua e criação

- Em toda tarefa, antes de concluir, revise a skill aplicável e incorpore nela os aprendizados úteis e verificados do trabalho. Polir skills existentes faz parte da tarefa; não espere um pedido separado.
- Se não houver uma skill adequada, crie uma em `.agents/skills/ucl-immortals-*` quando o processo tiver potencial de repetição. Não crie uma skill para um fluxo isolado.
- Depois de criar ou editar uma skill canônica, execute `pnpm agent:sync-skills` e `pnpm agent:check-skills` para mantê-la sincronizada com Claude.

Use a skill correspondente quando o pedido envolver:

- qualquer implementação, correção, refatoração, revisão ou escolha de dependência: `ucl-immortals-ponytail` (modo padrão; combine com a skill específica do domínio);
- fluxo geral de alteração: `ucl-immortals-feature-workflow`;
- geração ou edição de imagens de qualquer domínio: `ucl-immortals-imagegen`, junto da skill específica do conteúdo;
- catálogo de jogadores: `ucl-immortals-add-players`;
- carta Única e sua arte: `ucl-immortals-unique-cards`;
- eventos, objetivos e recompensas: `ucl-immortals-events`;
- capa de perfil e sua arte: `ucl-immortals-profile-covers`;
- molduras, avatares, fundos, capas, fontes ou gramados: `ucl-immortals-cosmetics`;
- motor da partida, campo ao vivo ou replay: `ucl-immortals-match-engine`;
- auditoria de docs, testes, memória e limpeza: `ucl-immortals-maintenance`.

As skills em `.agents/skills/` são canônicas para Codex. Cópias em `.claude/skills/` são mantidas pelo script de sincronização. As skills existentes `brainstorm` e `quick-design` do Claude continuam independentes.
