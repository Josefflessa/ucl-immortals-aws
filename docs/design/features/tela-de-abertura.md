# Tela de abertura

A abertura estática fica em `client/index.html` para aparecer antes do React e do CSS do jogo. Ela mantém o logo, a barra de carregamento, a espera por `ucl:initial-data-ready` e o botão de entrada com áudio liberado.

O fundo usa duas artes WebP em `client/public/splash/`: `opening-desktop.webp` (1672 × 941) e `opening-mobile.webp` (941 × 1672). O CSS escolhe a composição vertical em telas estreitas ou em orientação retrato. Cada arte é pré-carregada somente quando sua condição de tela corresponde. Em celular na horizontal, a abertura e a arte ficam ocultas junto da tela de bloqueio de orientação.

O progresso é um campo de futebol em SVG: as linhas douradas são desenhadas conforme o carregamento real (`--splash-progress`) e o gramado acende quando o jogo está pronto, antes do botão Entrar. É só CSS e SVG inline, sem custo de rede, e com `prefers-reduced-motion` a entrada animada para.

As artes deixam a região central escura para o logo e a barra permanecerem legíveis. Ao substituir uma delas, preserve o enquadramento do ponto central e confira os arquivos em `WebP` antes de atualizar o caminho.
