# 4º NPC do Mercado — conceitos de personagem (guardados)

**Status:** exploração guardada em 2026-12-06. Nada escolhido nem implementado. A função do NPC segue em aberto. A proposta anterior, com o Otto e os Contratos, está em [contratos-npc-mercado-proposta.md](../contratos-npc-mercado-proposta.md).

## Direção pedida pelo usuário

- Nada de bicho de avental nem pessoa comum: fantasia ou ficção, personagem com grande personalidade.
- Não precisa ser ligado ao jogo (a primeira lista foi recusada por ligar demais).
- Mesmo estilo e estrutura das cenas de Barney, Larry e Clotilde: parede, personagem atrás do balcão, painel e piso vazios para os botões, uma cor dominante com dourado.
- Sem "cara de IA": assimetria, defeitos, remendos, cenário que conta história, sem prateleiras espelhadas.

## Os 10 conceitos (3ª rodada)

Imagens de conceito em retrato 2:3 nesta pasta. São referência de direção, não arte final.

| Conceito | Quem é | Função possível | Cor |
|---|---|---|---|
| [Vovó Quinquilha](quinquilha.webp) | Bruxa estilo Baba Yaga, xale de cachecóis, cabana sobre perna de galinha | Tarefas impossíveis (desafios) | roxo berinjela |
| [As Três Irmãs](moiras.webp) | Três velhas costureiras, fio dourado e tesoura | Personalizar kits e cartas | lilás |
| [O Holofote](holofote.webp) | Fantasma de estádio demolido, cabeça de refletor, bilheteria | Cartas históricas | azul-noite |
| [Tia Matilda](matilda.webp) | Troll cozinheira gigante e meiga, cantina | Marmitas com bônus | terracota |
| [O Rei do Banco](rei.webp) | Rei melodramático que nunca jogou | Reservas e banco | mostarda |
| [Detetive Impedimento](detetive.webp) | Noir sem rosto, persiana desenha linhas de campo | Olheiro e pistas | cinza-carvão |
| [O Placar](placar.webp) | Placar antigo vivo, relógios de olhos | Histórico e estatísticas | azul-céu |
| [Maestro Bumbo](maestro.webp) | Regente de cabeça de bumbo | Cânticos e aberturas | vermelho-teatro |
| [Soneca](soneca.webp) | Vendedor de sonhos de pijama de bola | Dream Team | azul-índigo |
| [Gorgo](gorgo.webp) | Dragão goleiro aposentado guardando taças | Cofre e proteção | verde-azulado |

Observações da revisão:

- Mais fortes: As Três Irmãs, Tia Matilda, Soneca e o Rei do Banco.
- Gorgo lembra o Bowser (Nintendo). Afastar focinho e chifres antes de qualquer uso.
- Rei (mostarda) e Tia Matilda (terracota) ficam próximos do laranja do Barney, então a cor da faixa pede ajuste.
- Não verificado: versão larga para PC, recorte do rosto na caixa de fala, rosto a ~30% do topo.

## Ideias de rodadas anteriores (sem arte guardada)

Recusadas ou superadas, ficam só como registro: Gênio da Chuteira, Árvore das Chuteiras, Cara e Coroa, Doutor Cláusula, O Acréscimo (relógio do minuto 90+), O Olho do VAR, A Torcida, O Túnel (multiverso "e se?"), A Tecelã da Rede, O Visitante do Planeta Bola, Madame Esfera, Dona Zebra, Seu Tião, Gaspar, Capitão Maré e Dr. Pistão.

## Como gerar (receita que funcionou)

`codex exec -i <cena atual convertida em png> -s workspace-write -`, com o prompt por stdin. A cena atual entra só como referência de acabamento e estrutura. Peça personagem, adereços e paleta novos, atitude e assimetria, e proíba prateleiras espelhadas. Detalhes em `docs/agent/memory/arte-e-icones.md` e na skill `ucl-immortals-imagegen`.
