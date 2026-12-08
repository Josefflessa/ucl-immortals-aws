# Reorganização da tela do Modo Personalizado (2026-12-06)

Pedido do usuário: a tela estava confusa, com regras fora do lugar e sem ligação entre si (por exemplo, a Sobrevivência aparecia dentro de Formato e deixava formato, recrutamento e salas online à mostra). Refeita a organização, o layout e a ligação entre regras. Esta spec substitui a lista de oito mesas das specs anteriores, o resto delas continua valendo.

## Estrutura

Nove mesas em três grupos, uma por vez. A fonte dos nomes e dos grupos é `client/src/components/custom/sectionMeta.tsx`.

| Grupo | Mesa | O que tem |
|---|---|---|
| Competição | Modo | Tipo de jogo (Competição ou Sobrevivência), formato, times, tabela, calendário e mata-mata, ou as regras da corrida |
| Competição | Partida | Lesões, cartões, suspensões, prorrogação, química, evolução, relógio e intervalo tático |
| Competição | Bots | Dificuldade, curva de força, características e Únicas dos bots |
| Elenco | Montagem | Como montar (Draft, Híbrido, Sorteado, Álbum, Leilão), opções do draft, banco e reservas |
| Elenco | Jogadores | Origem das cartas, raridades, países, clubes, notas e bônus do Álbum |
| Elenco | Características | Quais podem aparecer e a chance nas cartas |
| Clube | Comando | Formações, táticas, técnicos, escudos, Técnico Prime e filosofia |
| Clube | Projetos | Missões e os oito projetos do clube |
| Clube | Economia | Créditos, palpites, loja, recrutamento e mercado e trocas online |

No PC, o menu lateral mostra os três grupos com as mesas embaixo de cada um. No celular, os grupos ficam em cima e as mesas do grupo escolhido embaixo. Cada mesa termina com o botão "Próxima" para percorrer em ordem. Cada mesa é um arquivo em `client/src/components/custom/panels/`, e `CustomRulesEditor.tsx` cuida só da navegação, da validação por mesa e do resumo. O que cada mesa recebe está em `editorCtx.ts`.

## Ligação entre regras

A fonte única é `shared/game/ruleset/compat.ts`, usada pelo editor, pelo resumo, pela validação e pelo servidor.

- **Tipo de jogo:** Competição ou Sobrevivência (`setGameKind`). Ligar a Sobrevivência volta o leilão para o draft e mantém o resto. Desligar mantém tudo menos as regras da corrida.
- **Com a Sobrevivência ligada** (`inactiveTopics`): somem formato e tabela, recrutamento, créditos por partida, palpites, missões e mercado e trocas online. No lugar do controle fica uma linha com cadeado e o motivo (`LockedRow`). O resumo troca a seção de competição pelas regras da corrida e tira essas linhas. Prorrogação, intervalo tático, loja e os créditos iniciais seguem valendo.
- **Leilão:** com a Sobrevivência, a opção fica apagada com o motivo (`lockedBuildMethods`), e a validação recusa a combinação (modelos antigos são corrigidos para o draft ao abrir, com aviso).
- **Sala online:** a Sobrevivência é só solo. A tela esconde "Criar sala" e o servidor recusa criar ou atualizar sala com ela (`roomRuleIssue`).
- **Projetos sem efeito** (`idleProjects`): o projeto aparece marcado ("Sem efeito agora") quando o que ele amplia está desligado. Recrutamento sem ofertas, Palpites sem palpites, Médico sem lesões, Torcida sem créditos por partida e Missões sem mural.
- Controles que já dependiam de outro seguem assim: suspensões só com cartões, prorrogação só com mata-mata, pontos da tabela só fora do mata-mata direto, chance de característica só com características liberadas, pontos de filosofia só com a filosofia ligada.

## Arte

Ícone novo `client/public/objects/prancheta.webp` (prancheta de técnico) para a mesa Comando, gerado com o Codex CLI no acabamento grafite e ouro dos outros objetos e registrado em `UiObject` e em `screenArt.ts`. O tipo de jogo usa o troféu e o ícone do modelo Sobrevivência.

## Onde cada problema aparece

Erros e avisos aparecem no topo da mesa onde se corrigem, e a bolinha da aba fica vermelha, amarela ou dourada. O mapa do caminho da regra para a mesa é `sectionOf` em `CustomRulesEditor.tsx`.

## Prévia e testes

- Prévia local: `#personalizado` (`client/src/pages/dev/CustomEditorPreviewPage.tsx`), com a página inteira sem servidor nem conta. Veja em 375x812 e em 1440x900.
- Testes: `shared/game/ruleset/compat.test.ts`.
- O sorteio ("Surpreenda-me") agora também varia mercado e trocas online, química, evolução, bônus do Álbum e os valores do leilão, e o teste `botTraits.test.ts` voltou a passar.
