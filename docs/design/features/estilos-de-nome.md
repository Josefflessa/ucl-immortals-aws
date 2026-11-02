# Estilos de nome

O catálogo compartilhado em `shared/game/nameStyles.ts` define a fonte, a chave e a origem de cada estilo. Entradas com `shopPrice` ficam disponíveis na loja de aparência; as demais são recompensas. As fontes da loja custam 200 moedas cada.

Assinatura (Caveat) e Vibrante (Righteous) foram aprovadas para a loja, por 200 moedas cada.

A compra é validada e registrada pelo servidor em `user_name_styles`. O jogador equipa estilos possuídos no Inventário; o mesmo estilo aparece no perfil, nas listas e nas salas. Os efeitos visuais ficam em `client/src/components/account/styledName.css`, com uma versão mais discreta para nomes pequenos e suporte a movimento reduzido. As fontes são carregadas sob demanda pelo Google Fonts.
