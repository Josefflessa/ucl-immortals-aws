# Design system: 3. Componentes: página, superfícies, ações e formulários

Parte do [design system](../DESIGN_SYSTEM.md), que tem o índice e as regras de uso. A numeração das seções é a original.

## 3. Componentes

Todos são exportados por `client/src/design-system/index.ts`. A classe CSS entre parênteses serve para quando o markup não pode usar o componente React (por exemplo, dentro de Radix ou de uma lista que já existe).

### Estrutura de página

**`AppShell`** (`.ui-app`): a raiz da tela.
- `immersive`: escurece o fundo.
- `backgroundImage`: imagem de fundo com degradê.

**`TopBar`** (`.ui-topbar`): barra superior das telas de fluxo (setup, draft, liga). Aceita `title`, `subtitle` (linha pequena embaixo), `center` (ex.: saldo), `right` (ex.: Sair) e `playerName`.

**`PageContainer`** (`.ui-page`): centraliza o conteúdo e aplica o gutter. Tem três larguras:

| Variante | Largura | Quando usar |
|---|---|---|
| padrão | 1200px | grades de escolha |
| `narrow` | 760px | uma coluna, formulário |
| `wide` | 1200px (limitado por `--ui-content-max`) | o mesmo que o padrão; telas do fluxo usam por convenção |

Todas as telas de um mesmo fluxo usam a mesma largura.

**`SectionHeader`**: kicker opcional, título, descrição e ações à direita.
- `level="page"` (padrão) gera um `h1` com a fonte display. Use só um por tela.
- `level="section"` gera um `h2` de 28px para blocos dentro da página.

**`FixedActionBar`**: barra fixa no pé da tela com a ação principal do passo.
- Use `narrow` quando a página for `narrow`.
- A ordem é: Voltar (ghost) à esquerda e a ação principal (`primary`, `size="large"`, ocupando o espaço) à direita.
- Reserve espaço no fim da página (`pb-28`) para a barra não cobrir conteúdo.
- Quando uma subpágina mantém a navegação inferior da conta, use `aboveBottomNavigation` para posicionar a ação logo acima dela. Reserve espaço para as duas barras e, a partir de `xl`, deixe a ação voltar ao pé da tela.

**Navegação inferior da conta:** a altura mobile usa `--ui-bottom-nav-h` (62px); barras fixas que se empilham com ela devem usar o token e incluir a safe area do dispositivo.

### Superfícies

**`Panel`** (`.ui-panel`), com `PanelHeader`, `PanelTitle` e `PanelBody` (`flush` remove o padding).

| Tom | Quando usar |
|---|---|
| `default` | painel padrão |
| `accent` | borda dourada, para o item em destaque |
| `inset` | rebaixado, para blocos dentro de outro painel |
| `live` | borda vermelha, para partida em andamento |

`density="compact"` reduz o padding. Use `Panel` para qualquer caixa com borda. Não monte caixas com `rounded-xl border bg-[#…]`.

**`Metric`**: rótulo, valor grande e detalhe. `tone` aceita `brand`, `success` e `danger`. Serve para resumos numéricos (overall, química, posição).

**`ChoiceCard`** (`.ui-choice`): um cartão selecionável inteiro (formato, dificuldade, treinador, formação). Não sobrescreva a borda e o fundo com `style` para o estado selecionado: o próprio componente já pinta o selecionado de dourado. A exceção é a dificuldade, que usa a cor da raridade.

**`ChoiceCheck`**: o selo dourado de "selecionado", com ✓, no canto superior direito do `ChoiceCard`. `size="small"` (22px) serve para colocar ao lado de um título; `color` troca o dourado pela cor da raridade. Substitui os círculos "✓" feitos à mão.
- `selected` mostra a borda dourada e define `aria-pressed`.
- O conteúdo é livre. O selo ✓ fica no canto superior direito.

### Ações

**`Button`** (`.ui-btn`): todo botão sólido é **chanfrado e chapado** (cantos de 8px, 6px no `small` e 12px no `large`, mais um lábio sólido embaixo de 3px, 2px e 4px); só o `ghost` não tem forma.

| `intent` | Uso | Aparência |
|---|---|---|
| `primary` | a ação principal (uma por tela) | ouro sólido com lábio escuro embaixo |
| `secondary` | ações comuns | grafite com contorno opaco, dourado no hover |
| `ghost` | Voltar, Cancelar, ações terciárias | sem fundo nem forma |
| `danger` | destrutivo (Sair da sala, Vender) | vermelho chanfrado |
| `success` | confirmar ganho | verde chanfrado |
| `info` | ação neutra destacada | ciano chanfrado |

| `size` | Altura | Fonte |
|---|---|---|
| `small` | 36px | 11px; uso em toolbars densas no desktop |
| padrão | 42px | |
| `large` | 52px | Bebas 20px, para a ação principal |

- `block` ocupa a largura toda.
- Abaixo de 420px de largura, o `large` reduz a fonte para 18px, para o rótulo da ação principal caber em uma linha.
- `loading` mostra um spinner e desabilita o botão.
- Estados: hover sobe 1px e clareia, foco mostra o anel `--ui-focus` por dentro da face (o `clip-path` cortaria um anel externo), desabilitado fica com 52% de opacidade e cursor bloqueado.
- No celular, o botão `small` precisa ficar dentro de uma área tocável de 44px.
- Ao pressionar, o lábio some e o botão desce 1px. Não há enfeite interno: o botão principal da Home é o mesmo `Button primary large`.
- Não dê fundo próprio (`bg-*`) a um `Button` sólido: o quadrado do fundo apareceria fora do chanfro. Mude a intenção, não a cor.

**`IconButton`** (`.ui-icon-btn`): botão só com ícone.
- `label` é obrigatório e vira `aria-label` e `title`.
- `size`: `small` (36px), padrão (40px) ou `large` (48px, fechar em tela cheia).

### Formulários

**`Input`** (`.ui-input`): altura de 44px, fundo rebaixado e borda dourada no foco.

**`Field`**: rótulo, controle, dica ou erro.

```tsx
<Field label="Nome do seu time" htmlFor="team-name" hint="Pelo menos 2 letras." error={erro}>
  <Input id="team-name" value={nome} onChange={…} />
</Field>
```

O erro substitui a dica, recebe `role="alert"` e pinta a borda do campo de vermelho.

**`Switch`** (`.ui-switch`): preferência ligada/desligada que vale na hora (`role="switch"`). Rótulo e dica à esquerda, trilho à direita; a linha inteira é o alvo de toque de 44px. Use em listas de preferências (ex.: Privacidade do Social); para escolher uma entre várias opções use `ChoiceCard` ou `Chip`.
