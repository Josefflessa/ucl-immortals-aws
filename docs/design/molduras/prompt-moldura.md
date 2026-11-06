# Prompt para gerar moldura de carta (Bola de Ouro e outras)

## Como usar

1. Anexe o arquivo `template-escudo-kane.png` como referência de formato.
2. Cole o prompt base e, em seguida, o bloco do nível (★2 a ★5), trocando o tema entre colchetes.
3. Gere os quatro níveis na mesma conversa, com a mesma referência, para manter a espessura igual.
4. Confira a validação manual (ver a seção "Validação") antes de colocar no jogo.

## Prompt base

Crie uma moldura decorativa para uma carta de jogador de futebol, com a mesma linguagem visual da carta da Bola de Ouro do Harry Kane: pintura a óleo com pinceladas visíveis, textura de espátula, folha de ouro amassada, luz dourada quente e fundo de azul-marinho profundo, com toques de vermelho e branco nas fitas. A carta é um escudo vertical, com topo arredondado e ponta embaixo. Não use desenho vetorial plano, brilho de plástico nem gradiente liso.

Use a imagem anexada como referência exata do formato. O contorno desse escudo é a janela da moldura, e a moldura envolve esse contorno por fora.

Regras de construção (obrigatórias):

- O interior do escudo fica totalmente transparente. Dentro do contorno não pode existir nenhum pixel desenhado, nenhuma sombra, nenhum brilho e nenhuma textura.
- A borda interna da moldura encosta no contorno do escudo da referência, sem folga e sem invadir.
- A faixa da moldura tem espessura constante e contida: no máximo 7% da largura da carta nos lados, 9% no topo e 6% na ponta de baixo. Nada mais grosso que isso.
- Os ornamentos ficam somente para fora do escudo e respeitam os mesmos limites. Use poucos detalhes, bem executados.
- Simetria horizontal perfeita. Nada de elementos soltos, sobreposições aleatórias ou assimetria.
- Materiais: ouro em folha, com pinceladas douradas e bordas irregulares, como a bola da referência de Kane. Ornamentos de ouro antigo com relevo pintado, luz vinda do alto à esquerda. Um detalhe discreto em vermelho ou branco nas fitas, nunca na faixa principal. Desgaste leve e poucos fragmentos de ouro soltos.
- Fundo transparente. Sem sombra projetada para dentro. Sem texto, números, letras, brasão, bola, rosto ou escudo novo.
- Tamanho final: 992 x 1585 pixels, com o escudo ocupando a mesma posição da referência.

Evite aparência de ícone ou adesivo: nada de contornos lisos, cores chapadas, brilhos repetidos, ornamento exagerado ou formas que não seguem a curva do escudo.

Não mude a proporção nem a posição do escudo da referência.

Tema desta moldura: [tema, por exemplo: "louros de oliveira e fitas discretas"].

## Bloco do nível

Acrescente ao prompt base apenas o bloco do nível que você está gerando.

- **★2**: um filete simples que acompanha o escudo, com pequenas pontas no topo.
- **★3**: filete duplo e folhas pequenas nas laterais, sem nada no topo.
- **★4**: os elementos do ★3 mais um detalhe central no topo, como uma estrela ou uma pequena bola.
- **★5**: o nível mais elaborado, com coroa discreta e louros, ainda dentro dos limites de espessura.

Nível atual: [★2, ★3, ★4 ou ★5].

## Modo em uma leva (★2 a ★5 de uma vez)

1. Anexe `template-4-escudos.png` (quatro escudos lado a lado, com 160 px vazios entre eles, na ordem ★2, ★3, ★4, ★5) como referência. O espaço entre os escudos deve ficar transparente.
2. Cole o prompt base e, em seguida, a lista dos quatro blocos de nível, dizendo que cada escudo recebe o bloco da sua posição. O tema é o mesmo para os quatro.
3. Salve a imagem gerada e rode `node scripts/cortar-molduras-4.mjs <imagem.png>`. Os recortes saem em `docs/design/molduras/saida/`.
4. Valide cada recorte separadamente pelas três checagens abaixo.

Se a imagem gerada não tiver a proporção do template, o script avisa e estica a imagem. Nesse caso, gere de novo.

Para recriar o template: `node scripts/cortar-molduras-4.mjs --gerar-template`.

## Validação (manual por enquanto)

Depois de gerar, confira as três coisas abaixo. O script de verificação automática ainda não existe.

1. **Janela interna**: a área transparente ligada ao centro deve coincidir com o escudo da referência (diferença menor que 1%).
2. **Invasão**: nenhum pixel opaco pode estar dentro do escudo da referência.
3. **Excesso**: a faixa e os ornamentos não podem passar de 7% (lados), 9% (topo) e 6% (ponta de baixo).

Se alguma das três falhar, gere de novo só aquele nível, com a falha na mensagem, por exemplo: "a faixa do topo passou de 9%. Refaça só o topo, mantendo o resto".

## Depois da validação

O encaixe no jogo é calculado a partir do próprio arquivo, pela janela transparente, como faz `scripts/kane-frame-fit.mjs`. Não é preciso ajustar à mão. Se o encaixe ficar fora, use a página `#molduras-kane` para conferir e ajustar, e então salve no código.
