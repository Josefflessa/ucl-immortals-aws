# Memória compartilhada do agente

Versionada no repositório privado para Codex e Claude recuperarem os mesmos aprendizados entre computadores. Aqui ficam só as regras sempre válidas e o índice dos temas. O histórico de decisões por assunto vive em `docs/agent/memory/`. Fatos técnicos ficam no mapa ou na documentação do domínio. Segredos, dados de acesso e configurações pessoais ficam fora do Git.

## Como ler (custo de tokens)

Leia só este arquivo no começo. Abra um tema abaixo apenas quando a tarefa tocar nele, e prefira `Grep` por palavra-chave dentro de `docs/agent/memory/` a abrir o arquivo inteiro. Cada tema guarda decisões datadas do usuário, que prevalecem sobre palpites.

| Tema | Abra quando for |
|---|---|
| [inicio-e-telas](memory/inicio-e-telas.md) | mexer no Início, abas, atalhos, cabeçalho, telas do PC |
| [campo-ao-vivo](memory/campo-ao-vivo.md) | mexer em bola, lances, desarmes, tela de gol |
| [cosmeticos-e-reacoes](memory/cosmeticos-e-reacoes.md) | criar moldura, fundo, capa, gramado, skin de gol, fonte ou reação |
| [arte-e-icones](memory/arte-e-icones.md) | gerar ícone, objeto, prévia visual, imagem ou música da Loja |
| [ui-e-animacoes](memory/ui-e-animacoes.md) | criar animação, cerimônia, modal de compra |
| [eventos-e-temporada](memory/eventos-e-temporada.md) | eventos, campanha Bola de Ouro, banners, Únicas, temporada |
| [guia-e-treino](memory/guia-e-treino.md) | Guia, partida de treino, Consulta do jogo |
| [catalogo-e-cartas](memory/catalogo-e-cartas.md) | adicionar jogador ou carta, carta Única |
| [produto](memory/produto.md) | Social, Novidades, recompensa diária, conta, amuletos, conquistas, vocabulário |
| [filosofia-e-caracteristicas](memory/filosofia-e-caracteristicas.md) | técnicos, filosofia, característica especial |
| [desempenho](memory/desempenho.md) | abertura, pré-carregamento, re-renderização, Álbum, D1 |
| [ambiente-e-previas](memory/ambiente-e-previas.md) | subir o jogo local, conta de teste, hook e harness |

## Regras sempre válidas (preferências confirmadas pelo usuário)

- **2026-11-13 — custo de tokens (pilar):** otimizar tokens e custo-benefício em todo o trabalho. Leituras pontuais (`Grep` e intervalo de linhas, nunca arquivo grande inteiro), poucas rodadas de ferramentas, verificação visual agrupada, sem varrer o repositório sem necessidade. Se a sessão acumular contexto demais, delegar tarefas independentes para outras sessões e avisar o usuário. Reforçado em 2026-11-27 após a queixa de consumo rápido: o contexto de base foi enxugado (esta memória em índice e temas, hook curto, leituras condicionais).
- **2026-11-04 — verificações curtas:** não esperar suítes longas. Use `pnpm check` e testes focados que cubram a mudança, e a suíte completa só a pedido explícito ou em mudança ampla.
- **2026-10-29 — escopo do agente:** especialista no jogo e no código do UCL Immortals, descobrindo cada sistema pelo repositório sem exigir explicações repetidas.
- **2026-10-29 — aprendizado persistente:** em qualquer assunto, revisar a conversa e guardar o que for duradouro no lugar certo (preferência aqui no tema certo, fato do jogo na doc do domínio, decisão na spec/ADR, procedimento em skill). Atualizar docs e skills e criar workflows reutilizáveis sem pedir permissão. Sincronizar as skills entre Codex e Claude.
- **2026-12-04 — Ponytail obrigatório desde a primeira versão e prévia visual:** seguir `ucl-immortals-ponytail` é obrigatório em toda mudança (não só ler a skill). Antes de entregar, revisar o `git diff` **e cada arquivo novo** linha por linha para cortar helpers de uso único, blocos duplicados, props, tipos e wrappers extras. Em qualquer entrega visual nova, criar prévia dev (`#...` em `client/src/main.tsx`) e deixar o servidor local de pé para o usuário ver. Fonte: cobrança explícita do usuário após entrega inflada do card de compartilhamento.
- **2026-11-03 — Ponytail como padrão:** menor mudança completa, reutilizar o que existe, manter validação, segurança, acessibilidade e verificações. Skill local compartilhada, sem hooks do plugin. Fonte: [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail).
- **2026-11-16 — atenções fixas em toda tarefa:** (1) PC, celular ou os dois, sem deixar um lado velho nem mexer no que não devia. (2) Treino guiado e Consulta atualizados quando a tela ou o catálogo mudar. (3) Novidades só com o que o jogador percebe, seguindo `docs/design/features/patch-notes.md` (correção interna não entra). (4) Leveza e poucas linhas lidas e escritas no D1. Texto operacional no `AGENTS.md`.
- **2026-10-29 — documentação e testes:** atualizar a documentação afetada no mesmo trabalho. Ajustar os testes quando regra ou valor mudar, sem enfraquecê-los, e ampliar a cobertura do que merecer proteção.
- **2026-12-02 — testes sempre acompanhando mudanças:** pedido do usuário após encontrar testes desatualizados. Ao alterar regra, conteúdo, texto, data ou fluxo, procurar e atualizar também testes e fixtures relacionados no mesmo trabalho e executá-los, preservando a cobertura da regra confirmada.
- **2026-12-05 — procurar o que já existe antes de desenhar tela:** antes de criar qualquer layout, aba, lista, campo ou card, procurar nas telas parecidas (draft, leilão, Álbum, Meu time, formação) e em `client/src/design-system/` o componente que já faz o trabalho e reutilizá-lo. Isso poupa trabalho e padroniza o design. Não inventar peça nova se existe uma igual ou parecida (ex.: abas `DraftTabs`, `TeamView` no "Meu elenco" da escolha do Álbum, que eu tinha feito do zero e o usuário mandou refazer). Fonte: cobrança explícita do usuário.
- **2026-12-06 — sem card dentro de card:** o usuário não gosta de caixa com borda e fundo dentro de outra (rejeitou o card do Time dos Sonhos por isso). Dentro de um painel ou modal, agrupe com título, espaço e linha divisória finos, sem caixa interna. Borda só no que é clicável (opção, botão) ou é a peça do jogo. Também evite ícone genérico e texto repetido na mesma tela.
- **2026-10-29 — interface visual:** seguir o design system em toda mudança de UI, estender de forma reutilizável quando faltar peça e preservar a linguagem própria dos assets fora do escopo (cartas, escudos, raridade).
- **2026-10-29 — manutenção:** limpar com segurança só o que for comprovadamente sem uso, e manter fluxos especializados para tarefas recorrentes.
- **2026-11-23 — backup do harness:** instruções, skills canônicas e docs do agente ficam no repositório privado. Nunca versionar credenciais, `.env*`, estado local do Wrangler ou configurações pessoais.
- **2026-11-06 — estilo de texto:** sem ponto e vírgula (`;`) em `.md` e em textos visíveis na interface. Separe com ponto, vírgula ou conjunção.
- **2026-12-05 — sem redundância nem rótulo óbvio:** o usuário não gosta de repetir contagens, nomes, subtítulos ou rótulos óbvios na mesma tela ou modal (ex.: subtítulo repetindo o placar, repetir os nomes dos jogadores em cada linha de uma lista de confrontos, ou escrever "mais recente primeiro" e "último" quando as datas já mostram a ordem). Prefira uma apresentação limpa, sem texto supérfluo. Fonte: reforçado na revisão do modal de Confronto Direto (originalmente 2026-12-02).
- **2026-10-29 — comunicação:** responder em português brasileiro, e mudar de idioma só quando o usuário pedir.

## Como atualizar esta memória

- Regra que vale para qualquer tarefa entra na lista acima, curta. Decisão ligada a um assunto entra no tema certo de `memory/`, com data e contexto curto. Se nenhum tema serve, crie um e acrescente a linha na tabela.
- Atualize uma preferência quando o usuário a declarar ou quando a mesma correção se repetir. Se mudou, substitua a regra antiga e registre a nova data, sem manter duas instruções conflitantes.
- Fatos sobre o jogo ficam em `PROJECT_MAP.md` ou no documento do sistema. Uma rotina estável vira skill, e uma tarefa isolada não.
- Mantenha este arquivo abaixo de uns 6 KB. Se crescer, mova o excesso para um tema.
