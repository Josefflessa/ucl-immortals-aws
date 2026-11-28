# Design system: 2.2 a 2.4 Tipografia, espaçamento e layout

Parte do [design system](../DESIGN_SYSTEM.md), que tem o índice e as regras de uso. A numeração das seções é a original.

### 2.2 Tipografia

Há três famílias:

| Token | Fonte | Uso |
|---|---|---|
| `--font-display` | Bebas Neue | títulos de página, de modal e de cartão; números grandes; botão grande |
| `--font-ui` | Inter | todo o resto da interface (padrão do `body`) |
| `--font-game` | Rajdhani | números e rótulos de jogo (atributos, placares compactos); classe `font-game` |

**Escala de tamanhos.** 10px é o piso para texto que precisa ser lido.

| Token | Tailwind | px | Papel |
|---|---|---|---|
| `--ui-fs-micro` | `text-micro` | 10 | badge, contador, meta mínima |
| `--ui-fs-caption` | `text-caption` | 11 | kicker, rótulo de seção, aba, rótulo de campo |
| `--ui-fs-label` | `text-label` | 12 | título de painel, texto de tabela, dica de campo |
| `--ui-fs-body-sm` | `text-body-sm` | 13 | botão, texto denso, banner |
| `--ui-fs-body` | `text-body` | 14 | texto de leitura padrão |
| `--ui-fs-lead` | `text-lead` | 15 | subtítulo de página |
| `--ui-fs-title-sm` | `text-title-sm` | 18 | marca, título de cartão (display) |
| `--ui-fs-title` | `text-title` | 20 | título de estado vazio, botão grande, saldo |
| `--ui-fs-title-lg` | `text-title-lg` | 22 | título de modal |
| `--ui-fs-heading` | `text-heading` | 28 | título de seção dentro da página |
| `--ui-fs-display` | `text-display` | 30–46 | título da página (um por tela) |

**Entrelinha:** `--ui-leading-none` (1, títulos display), `--ui-leading-tight` (1.2, rótulos), `--ui-leading-snug` (1.4, texto denso) e `--ui-leading-normal` (1.55, parágrafos). No Tailwind: `leading-ui-*`.

**Peso:** `--ui-weight-regular` 400, `-medium` 500, `-semibold` 600, `-bold` 700 e `-heavy` 800. A Bebas Neue tem um peso só (400).

**Tracking**, para texto em caixa alta. No Tailwind: `tracking-display`, `tracking-caps` etc.

| Token | em | Uso |
|---|---|---|
| `--ui-tracking-display` | 0.045 | título de página |
| `--ui-tracking-tight-caps` | 0.06 | aba |
| `--ui-tracking-caps` | 0.08 | botão, badge, título de modal |
| `--ui-tracking-wide-caps` | 0.12 | título de painel, rótulo de seção, rótulo de métrica |
| `--ui-tracking-kicker` | 0.14 | kicker acima de título |

**Receitas de texto:**

| Papel | Receita |
|---|---|
| Título da página | `SectionHeader` (h1, `--ui-fs-display`, Bebas) |
| Título de seção | `SectionHeader level="section"` (h2, 28px) |
| Kicker | `.ui-kicker`: 11px, heavy, caixa alta, dourado |
| Rótulo de seção | `.ui-section-label`: 11px, heavy, caixa alta, cinza |
| Título de painel | `PanelTitle`: 12px, heavy, caixa alta |
| Parágrafo | `.ui-text-body`: 14px, `--ui-text-soft`, 1.55 |
| Metadado | `.ui-text-meta`: 12px, `--ui-text-muted` |

### 2.3 Espaçamento

A base é de 4px. Os meios passos (6, 10, 14, 18 e 22) servem só para miolo denso de componente. Para o layout da página, use os passos inteiros.

| Token | px | | Token | px |
|---|---|---|---|---|
| `--ui-space-0-5` | 2 | | `--ui-space-4` | 16 |
| `--ui-space-1` | 4 | | `--ui-space-4-5` | 18 |
| `--ui-space-1-5` | 6 | | `--ui-space-5` | 20 |
| `--ui-space-2` | 8 | | `--ui-space-5-5` | 22 |
| `--ui-space-2-5` | 10 | | `--ui-space-6` | 24 |
| `--ui-space-3` | 12 | | `--ui-space-8` | 32 |
| `--ui-space-3-5` | 14 | | `--ui-space-10` | 40 |
| | | | `--ui-space-12` | 48 |
| | | | `--ui-space-16` | 64 |

Equivalência com o Tailwind: `gap-4` vale 16px, que é `--ui-space-4`. As classes `p-*`, `gap-*` e `m-*` do Tailwind usam a mesma base de 4px, então `gap-3` e `p-4` já estão na escala. Evite valores arbitrários como `gap-[13px]`.

**Ritmo vertical recomendado:**

| Distância | Valor |
|---|---|
| Entre seções de página | 32px (`space-8`) |
| Entre painéis de uma mesma seção | 16px (`space-4`) |
| Dentro de um painel | 12–16px |
| Entre um rótulo e o seu valor | 4–6px |

### 2.4 Layout

| Token | Valor | Uso |
|---|---|---|
| `--ui-content-max` | 1200px | largura padrão de `PageContainer` |
| `--ui-page-narrow` | 760px | `PageContainer narrow`: formulários, escolha única, leitura |
| `--ui-page-wide` | 1280px | reservado. Hoje `PageContainer wide` continua limitado a `--ui-content-max` (1200px), igual ao padrão |
| `--ui-measure` | 680px | largura máxima de um parágrafo |
| `--ui-gutter` | 16 / 24 / 32px | margem lateral (mobile, ≥640px, ≥1024px) |
| `--ui-page-top` / `--ui-page-bottom` | 20–32 / 48px | respiro do topo e do pé da página |
| `--ui-topbar-h` | 64px | altura da barra superior |
| `--ui-modal-w-sm` / `--ui-modal-w` / `--ui-modal-w-wide` / `--ui-modal-w-xl` | 400 / 560 / 760 / 1180px | largura dos modais (`sm`, `md`, `wide`, `xl`) |

**Breakpoints em uso:**

| Largura | Comportamento |
|---|---|
| < 640px | celular: uma coluna e barra de ação fixa |
| ≥ 640px | `sm`: duas colunas em grades de escolha |
| ≥ 900px | grades largas (mercado, revisão) |
| ≥ 1024px | `lg`: três colunas e coluna lateral |
| ≥ 1280px | `xl`: o PC. Abas laterais (`ui-tabs--side`), navegação de texto no cabeçalho e as laterais fixas da seção "PC" (4.1) |
| ≥ 1536px | `2xl`: conteúdo de 1440px, mais colunas nas grades |
| ≥ 1920px | conteúdo de 1640px |
