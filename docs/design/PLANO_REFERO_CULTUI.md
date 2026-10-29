# Plano: Refero Styles + Cult UI nas telas de conta

Escopo: as telas antes da competição — Início, topo (moedas/avatar), Loja, Rankings, Amigos, Histórico, Perfil (mural, conquistas, personalização), Eventos. Nada muda no draft, na liga ou na partida.

Objetivo: aperfeiçoar o que já existe, não trocar a identidade. Fundo navy, dourado como única cor de ação, Bebas nos títulos e números, Inter no texto.

## 1. O que cada fonte entrega

### Refero Styles — referência, não visual pronto
Cada estilo traz um DESIGN.md com cores, tipografia, espaçamento, raios e o que fazer e evitar. Abre sem login. Não há estilos de jogos de futebol nem da Riot/EA; os mais úteis para o nosso caso:

| Estilo | O que levar para o jogo |
|---|---|
| [Linear](https://styles.refero.design/style/90ce5883-bb24-4466-93f7-801cd617b0d1) | 4 tons de fundo em camadas, separados por linha fina de 1px e sem sombra; 4 tons de texto; uma só ação em destaque por tela. |
| [WHOOP](https://styles.refero.design/style/05053a60-1964-4154-9d58-ebdf6352ed3a) | Número grande + rótulo pequeno para estatísticas: o padrão de pontos, posição, moedas e recordes. |
| [Discord](https://styles.refero.design/style/faec4b0c-cf93-4150-97de-0a8e7eed1840) | Título em caixa alta com entrelinha bem curta; texto corrido num tom acinzentado, branco só nos títulos; raios 12 / 16 / 24. |
| [Xbox.com](https://styles.refero.design/style/3792d0ca-6c74-4667-a64d-76efe9f87076) | Arte de ponta a ponta nos blocos (pacotes, banners); selo pequeno amarelo para "novo"/"limitado". Só o padrão, as cores são de tema claro. |

Os DESIGN.md não trazem animação (duração, curva), então o movimento vem do Cult UI e das regras do nosso design system.

### Cult UI — peças animadas, copiadas uma a uma
Biblioteca gratuita (MIT) de componentes para React + Tailwind 4. Não precisa adotar o shadcn: cada componente tem o código completo em `https://www.cult-ui.com/r/<nome>.json` e pode ser copiado sozinho.

Ajustes na hora de trazer cada peça:
- trocar `motion/react` por `framer-motion` (mesma API; já usamos);
- trocar as variáveis do shadcn (`--background`, `--card`, `--muted`, `--border`, `--radius`…) pelos nossos tokens `--ui-*`;
- trocar `next/image` por `<img>` onde aparecer;
- respeitar `prefers-reduced-motion`;
- guardar em `client/src/design-system/motion/`, exportado pelo design system e documentado em `DESIGN_SYSTEM.md`.

Dependência nova possível: `react-use-measure` (pequena), só se a peça escolhida pedir.

**Escolhidos:** rolling-number, direction-aware-tabs, expandable, texture-button, timer, popover, text-animate.
**Testar antes de decidir:** shift-card (pacotes da loja), dynamic-island (avisos), texture-card (cabeçalho do perfil).
**Fora:** tudo de IA (prompt, halo, blob), Border Beam, botões com gradiente, mockups de Mac/iPhone, dock, Metal Button, Shadow Card, carrossel 3D, family-drawer (traz `vaul`; o `GameModal` já resolve).

## 2. Onde entra cada coisa

| Tela | Mudança | Fonte |
|---|---|---|
| Topo | Saldo de moedas rola até o novo valor ao ganhar ou gastar. | rolling-number |
| Início | Valores dos cards de progresso no padrão número + rótulo; pontos do ranking rolam ao mudar. | WHOOP, rolling-number |
| Rankings | Abas Pontos/Recordes com transição que segue a direção; faixa "Sua posição" com número grande; linhas separadas por linha fina, sem caixas. | direction-aware-tabs, WHOOP, Linear |
| Histórico | Cada competição abre no próprio lugar (resumo → campanha, artilheiros, prêmios) em vez de trocar de tela. | expandable |
| Perfil | Detalhe da conquista ao tocar no selo; título animado só ao desbloquear; cabeçalho com textura (teste). | popover, text-animate, texture-card |
| Loja | Botão "Comprar" com textura; contagem até a troca diária dos Banners 1 e 2 e até o fim de banners de evento; blocos de pacote com arte de ponta a ponta. | texture-button, timer, Xbox |
| Eventos | Contagem até o fim de cada evento. | timer |
| Amigos | Aviso de pedido, mensagem e convite de sala numa pílula que expande (teste). | dynamic-island |
| Todas | Fundos em 4 tons, sem sombra nos cards; texto corrido acinzentado; uma ação dourada por tela. | Linear, Discord |

## 3. Etapas

Cada etapa: captura antes e depois no PC e no celular, checagem de tipos, nada de commit sem pedir.

1. **Base.** Criar `design-system/motion/`. Trazer rolling-number e direction-aware-tabs já adaptados. Revisar os tokens de fundo, texto e sombra com base no Linear/Discord, mudando valores e não nomes. Aplicar o rolling-number nas moedas do topo.
2. **Rankings e Início.** Abas novas, faixa "Sua posição" e linhas do ranking; números dos cards de progresso.
3. **Histórico.** Competições que abrem no lugar (expandable).
4. **Loja e Eventos.** texture-button, timer, arte de ponta a ponta nos pacotes; testar shift-card e manter só se melhorar.
5. **Perfil e Conquistas.** popover no selo, text-animate no desbloqueio; testar texture-card no cabeçalho.
6. **Amigos.** Testar a dynamic-island para avisos; se ficar com cara de iPhone, manter os avisos atuais.

## 4. Regras para não virar "cara de IA"

- No máximo um momento animado por tela; o resto parado.
- Animação responde ao que a pessoa fez (ganhou moedas, trocou de aba, abriu um item), nunca enfeite em loop.
- Cor de ação continua só o dourado; nada de gradiente de borda ou brilho correndo.
- Toda peça nova entra no design system e é usada igual em todas as telas.
- Se uma peça não melhorar a tela na captura, sai.
