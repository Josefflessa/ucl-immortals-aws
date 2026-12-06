# Feature: Prancheta de formações
**Data**: 2026-11-29 · **Tamanho**: M · **Status**: implementada (regra, tela com arrasto e custo por jogador), Novidades pendente (precisa de imagem)

## Pitch
Depois do draft, na janela Formação do time, o jogador toca numa posição do campo e troca a função dela por uma vizinha (ponta vira meia aberto, meia vira volante). As etiquetas e as barras de impacto mudam na hora.

## Regras
- **Posição livre dentro de uma área** (`shared/game/formationVariants.ts`): cada jogador de linha é arrastado para qualquer ponto de uma elipse ao redor da posição original (`REACH`: 24 de largura e 17 de altura, em unidades do campo). O goleiro é fixo. O ponto fica entre 10 e 90 na largura e 10 e 86 na altura.
- **A função sai da zona onde ele é solto** (`roleAt`): cinco faixas de altura (ataque, meia, meio, volante, defesa) e duas laterais (menos de 20 e mais de 80 de largura). É a mesma regra para a tela e para o servidor, e confere com a função de toda formação base.
- **O espaço é medido onde as cartas são desenhadas.** O campo de cartas ("Meu time" e resultado) desenha cada formação base com a tabela `CARD_FIELD_Y` (em `formationVariants.ts`, a mesma que o `FormationField` usa), diferente das coordenadas cruas do jogo. A regra converte cada posição para o campo de cartas (`cardFieldY`: a altura da tabela mais o quanto o jogador foi movido) antes de medir, e o campo desenha a formação ajustada pela mesma conversão, então quem não foi movido nunca muda de lugar. Medido nessa régua, a média de espaço livre é 38%, o pior caso 12% e nenhuma posição fica abaixo de 10%. Os limites foram escolhidos por medição: 14 e 13 deixavam mais espaço (51%) mas encolhiam as cartas até 64%, pequeno demais; 17 e 16 prendiam jogadores.
- **Soltar num ponto proibido leva ao ponto permitido mais próximo** (`nearestValidSpot`), em vez de recusar: o jogador alcança o limite real. As zonas vermelhas mostradas ao segurar vêm de `forbiddenBox` e as bordas do campo ficam sombreadas.
- **Espaço mínimo pelo tamanho da carta** (`tooClose`): a carta no campo da escalação ocupa cerca de 19 por 18 e a regra deixa as cartas se encostarem só um pouco na quina (medido: com a carta inteira sem encostar, 23 de 60 posições ficavam presas), então dois jogadores precisam estar a 16 de lado ou a 15 de altura (também do goleiro). Isso vale também na partida e no resultado.
- **Moldura de nível.** A moldura (★2 a ★5) passa para fora do corpo da carta (até cerca de 10% dos lados, 16% em cima e 10% embaixo, `ALBUM_FRAME_MAX_REACH`). Quando o campo mostra o nível do álbum (`showAlbumLevel`), o encolhimento das cartas (`cardFitScale`) conta metade dessa saliência (a moldura é um enfeite fino e o jogo já deixa uma encostar na vizinha), então o corpo de uma carta nunca cobre o da vizinha e a moldura pode cobrir até cerca de 8% dela (4% nas formações padrão). Auditado em larguras de 360 a 430px com cerca de 450 ajustes aleatórios: corpo sobre corpo 0%, moldura sobre corpo vizinho no pior caso 7,9%, e as cartas encolhem no pior caso até cerca de 85% (média de 95%). Na tela larga (760px) quase não encolhem.
- Sem limite de quantos jogadores se movem ou de quantidade mínima por setor. Os limites de área, campo e espaço entre cartas continuam valendo. Se não houver jogador no setor, o motor escolhe outro jogador de linha para o lance.
- O ajuste vive no `formationId`: `4-3-3~7:7250,8:1536` (vaga e `xxyy`, em ordem crescente). Nada novo é salvo, então solo, online, replay e último time já carregam o ajuste. As vagas não movidas mantêm a posição exata da formação base.
- `getFormation(id)` resolve base ou ajustada, e `tryMove` valida um movimento e devolve o motivo (fora do campo, fora da área, perto demais, regra do time). Pedra-papel-tesoura, bônus do técnico preferido, missões de formação e a regra de formações liberadas leem a formação base (`baseFormationId`).
- Perfil de jogo (`formationProfile`): a contagem das funções de defesa, meio, ataque e lados determina o perfil em todas as formações, inclusive nas bases. Após três posições acima ou abaixo da referência, as demais contam pela metade. Andar dentro da mesma função não muda o perfil.
- O custo está no jogador: quem fica fora da posição segue as regras atuais (secundária −10%, fora de posição −15%, `OOP_STAT_MULT`). A tela mostra o contorno amarelo ou vermelho e a frase do jogador selecionado.
- O campo ao vivo (`homeShape`) e o campo da escalação (`FormationField`) leem `formation.positions`, então desenham as posições novas (coberto por teste no ao vivo).

## Interface
A janela Formação (`FormationSelector`, reformulada em 2026-11-29 por ser extensa demais) tem quatro blocos: formações em botões compactos (duas fileiras no celular), impacto no jogo, a Prancheta e os confrontos. No celular é uma coluna com o impacto acima do campo, para continuar à vista enquanto se arrasta. No PC são duas colunas: a Prancheta à esquerda e formações, impacto e confrontos à direita. Os confrontos dizem "Vantagem contra" e "Desvantagem contra", com a nota de que é um bônus e não garante o resultado ("Vence" e "Perde para" davam a ideia errada). Saíram o cabeçalho "Formação atual", os textos longos e os botões ⓘ por formação (a Prancheta já desenha as posições). `FormationPreviewModal` ficou sem uso.

`FormationTuner` dentro de `FormationSelector` (janela Formação do time, PC e celular). Linguagem chapada do design system: campo com listras de duas cores, régua de zonas ao lado (a zona sob o jogador acende), área tracejada do jogador, rótulo ao vivo com a função (ou o motivo, em vermelho), quadro do jogador selecionado com nome, função e custo, "Voltar ao lugar" e "Voltar ao padrão". Teclado: setas movem o jogador focado, Delete o devolve, Escape sai.

## Custo no D1
Nenhum: o ajuste vai dentro do `formationId` que já é gravado. Sem consulta nova.

## Pendente
- Item em Novidades (precisa de imagem).
- Passo do treino guiado e da Consulta falando da Prancheta (hoje a Consulta lista só as formações base).
- Teste de integração do servidor com id ajustado.
