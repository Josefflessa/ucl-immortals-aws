# Prompt para gerar moldura de carta (Bola de Ouro e outras)

## Como usar

1. Anexe o arquivo `template-escudo-kane.png` como referência de formato.
2. Cole o prompt abaixo, trocando os campos entre colchetes.
3. Gere a moldura em PNG com fundo transparente.
4. Rode a validação (ver a seção "Validação") antes de colocar no jogo.

## Prompt

Crie uma moldura decorativa para uma carta de futebol. A carta é um escudo vertical, com cantos de cima arredondados e ponta embaixo.

Use a imagem anexada como referência exata do formato. A moldura envolve esse escudo por fora.

Regras obrigatórias:

- A área interna do escudo (a parte da carta com o jogador, o overall e os atributos) deve ficar totalmente transparente. Nada pode ser desenhado dentro do contorno do escudo.
- A borda interna da moldura deve encostar exatamente no contorno do escudo da referência, sem folga e sem invadir.
- Os ornamentos (coroa, louros, bola, pontas) ficam somente para fora do escudo.
- Máximo de [14]% da largura da carta de excesso para fora em cada lado, e de [18]% em cima.
- Estilo: [ouro envelhecido com brilho, relevo metálico, detalhes de [TEMA]].
- Fundo transparente. Sem sombra projetada no interior. Sem texto e sem brasão.
- Simetria horizontal perfeita.
- Tamanho final: 992 x 1585 pixels, com o escudo ocupando a mesma posição da referência.

Tema desta moldura: [descreva o tema, por exemplo: "troféu de ouro com louros"].

Não invente um escudo novo. Não mude a proporção nem a posição do escudo da referência.

## Validação (automática)

Depois de gerar, rode a verificação, que mede três coisas:

1. **Janela interna**: a área transparente ligada ao centro deve coincidir com o escudo da referência (diferença menor que 1%).
2. **Invasão**: nenhum pixel opaco pode estar dentro do escudo da referência.
3. **Excesso**: o ornamento não pode passar dos limites de [14]% (lados) e [18]% (topo).

Se alguma das três falhar, gere de novo com a mensagem de erro no prompt, por exemplo: "a janela interna não coincidiu. Refaça só a borda interna".

## Depois da validação

O encaixe no jogo sai sozinho: a janela da moldura é medida do próprio arquivo, então não é preciso ajustar à mão. O script de encaixe faz isso (o mesmo cálculo de `scripts/kane-frame-fit.mjs`).
