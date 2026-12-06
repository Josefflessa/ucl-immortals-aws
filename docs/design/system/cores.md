# Design system: 2.1 Cores

Parte do [design system](../DESIGN_SYSTEM.md), que tem o índice e as regras de uso. A numeração das seções é a original.

## 2. Tokens

Todos os tokens ficam em `:root` dentro de `tokens.css`. No CSS, use `var(--ui-…)`. No Tailwind, use a utilidade da ponte quando ela existir (`text-label`) ou o valor arbitrário com variável (`bg-(--ui-surface-2)`, `z-(--ui-z-modal)`).

### 2.1 Cores

**Superfícies**, da mais funda para a mais alta:

| Token | Valor | Uso |
|---|---|---|
| `--ui-bg` | #080810 | fundo da página |
| `--ui-bg-raised` | #0b0b14 | barra superior, modal |
| `--ui-surface-inset` | #08080f | campos de texto, áreas rebaixadas |
| `--ui-surface-1` | #0f0f1a | painel padrão, cartão de escolha |
| `--ui-surface-2` | #14142a | painel de destaque, hover, cabeçalho de modal |
| `--ui-surface-3` | #1a1a2a | hover forte, trilho de progresso, skeleton |

Os aliases antigos (`--ui-surface`, `--ui-surface-muted`, `--ui-surface-strong`, `--ui-panel-inset`) continuam valendo, mas o código novo deve usar os nomes numerados.

**Linhas:** `--ui-line-subtle` (borda padrão de painel), `--ui-line` (campos, bordas tracejadas), `--ui-line-strong` (hover, botão secundário) e `--ui-focus` (anel de foco do teclado).

**Texto**, do mais forte para o mais fraco:

| Token | Uso |
|---|---|
| `--ui-text` | títulos e valores |
| `--ui-text-soft` | texto de leitura e títulos de painel |
| `--ui-text-muted` | descrições, metadados e rótulos |
| `--ui-text-faint` | placeholder e informação terciária. Passa no AA (4.5:1 ou mais), mas é o tom mais fraco: não use em informação principal |

**Marca:**

| Token | Uso |
|---|---|
| `--ui-brand` | borda e indicador ativo |
| `--ui-brand-strong` | texto dourado e botão primário |
| `--ui-brand-hover` | hover do botão primário |
| `--ui-brand-soft` | fundo de badge e destaque suave |
| `--ui-brand-line` | borda dourada translúcida (painel de destaque, modal) |
| `--ui-brand-ink` | texto sobre o dourado |

**Estados:** cada um tem a cor principal, o fundo suave (`-soft`) e a borda (`-line`).

| Estado | Token | Quando |
|---|---|---|
| Informação | `--ui-info`, `--ui-info-soft`, `--ui-info-line` | dicas e neutros com destaque |
| Sucesso / vantagem | `--ui-success` | ganho, confirmação, "vantagem contra", química alta |
| Atenção | `--ui-warning` | limite próximo, "um pouco menos" |
| Perigo | `--ui-danger` | erro, derrota, ação destrutiva |
| Cautela / desvantagem | `--ui-caution` | "desvantagem contra", negativos leves que não são erro |
| Ao vivo | `--ui-live` | partida em andamento |

**Preenchimentos sólidos de botão:** `--ui-success-hover` e `--ui-success-ink`; `--ui-cyan`, `--ui-cyan-hover` e `--ui-cyan-ink` (botão `info`); `--ui-danger-fill`, `--ui-danger-fill-hover` e `--ui-danger-ink`.

**Jogo:** `--match-home` e `--match-away` são as cores dos lados da partida (não são cores da marca). As raridades vão de `--rarity-bronze` até `--rarity-immortal`.

> Vantagem usa sempre `--ui-success` e desvantagem usa `--ui-caution` (laranja). Não crie verdes, laranjas ou vermelhos novos (`#5EDB82`, `#22C55E`, `#F97316` etc.).
