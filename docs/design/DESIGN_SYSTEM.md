# Design system do UCL Immortals

Referência única da interface do jogo: tokens, componentes, layout e textos.

- **Código:** `client/src/design-system/` (`tokens.css`, `identity.css`, `primitives.tsx`, `objects.tsx`, `patterns.tsx`, `index.ts`).
- **Ponte com o Tailwind:** `client/src/index.css` (bloco `@theme inline`).
- **Escopo:** o sistema cobre a "moldura" da interface: páginas, painéis, botões, abas, modais e textos. Cartas de jogador, escudos, estádios, retratos e a arte de raridade têm a própria linguagem visual e ficam fora dele.

Importe sempre de `@/design-system` (ou `../design-system`):

```tsx
import { Button, Panel, PanelHeader, PanelTitle, PanelBody, SectionHeader } from '@/design-system';
```

## Índice (abra só a parte que a tarefa toca)

O documento foi dividido por assunto para ler menos a cada tarefa. A numeração das seções continua a mesma, então referências como "seção 4.1" ou "2.7" apontam para o arquivo da tabela. Use `Grep` nos arquivos de `docs/design/system/` para achar um token, componente ou padrão.

| Seções | Arquivo | Conteúdo |
|---|---|---|
| 1 | [system/principios.md](system/principios.md) | 1. Princípios |
| 2 (intro), 2.1 | [system/cores.md](system/cores.md) | 2.1 Cores |
| 2.2, 2.3, 2.4 | [system/tipografia-espacamento-layout.md](system/tipografia-espacamento-layout.md) | 2.2 a 2.4 Tipografia, espaçamento e layout |
| 2.5, 2.6, 2.7 | [system/forma-camadas-identidade.md](system/forma-camadas-identidade.md) | 2.5 a 2.7 Forma, camadas e identidade visual (chanfros, objetos) |
| 3 (intro), Estrutura de página, Superfícies, Ações, Formulários | [system/componentes-base.md](system/componentes-base.md) | 3. Componentes: página, superfícies, ações e formulários |
| Navegação, Feedback, Diálogos | [system/componentes-navegacao-dialogos.md](system/componentes-navegacao-dialogos.md) | 3. Componentes: navegação, feedback e diálogos |
| TourLayer, Guia, Novidades, utilitários de layout | [system/componentes-tutorial-guia-novidades.md](system/componentes-tutorial-guia-novidades.md) | 3. Componentes: tutorial, Guia, Novidades e utilitários |
| 4, 4.1, 4.1b, 4.2 | [system/padroes-de-tela.md](system/padroes-de-tela.md) | 4. Padrões de tela (inclui 4.1 PC, 4.1b, 4.2 Início no PC) |
| 5, 6, 7 | [system/textos-acessibilidade-migracao.md](system/textos-acessibilidade-migracao.md) | 5. Textos, 6. Acessibilidade e 7. Migração |

Tela nova ou mudança visual: leia `principios.md` e a parte do que você vai tocar (por exemplo, `componentes-base.md` para botões e painéis, `padroes-de-tela.md` para layout), e compare com uma tela vizinha.
