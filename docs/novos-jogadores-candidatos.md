# Candidatos a novas cartas

## Critérios de curadoria vigentes (2026-10-31)

- **Versão = pessoa + clube.** Uma carta nova pode ser de uma pessoa nova ou de alguém que já está no jogo, desde que em outro clube canônico (`clubIdForName`). Confira com `pnpm catalog --versions <nome>`. Cartas novas levam `eaId`.
- **Foto da versão certa.** Use a face da própria edição (`cdn.futwiz.com/assets/img/<edição>/faces/<eaId>.png`), só o rosto recortado. Arte de corpo inteiro ou com pose (estilo carta Única) não entra. Depois de uma transferência, o EA reaproveita a face com a camisa antiga: a foto não pode ser igual à de uma edição em outro clube, e a camisa é conferida a olho. O processo completo está na skill `ucl-immortals-add-players`.
- **Lendas com retrato de ícone (sépia ou preto e branco).** São no mínimo **lendárias (88)**. A elite é **imortal (94)**: quem tem nota de Ícone ≥ 91 no FC 27 (futwiz), mais Yashin. Hoje são Pelé, Maradona, Ronaldo, Zidane, Ronaldinho, Maldini, Cruyff, Garrincha, Gerd Müller, Charlton, Puskás, Kahn, Cafu, Zico, Baresi, Eusébio, Baggio, Xavi, Gullit e Yashin, mais Iniesta, Henry e Buffon, que em 2026-11-21 ganharam o retrato de Ícone e a nota 94 nas próprias cartas (Barcelona 2010/11, Arsenal 2005/06 e Juventus 2002/03), e as novas Zlatan (Inter 2008/09) e Carlos Alberto Torres (Santos 1969/70). O catálogo só aceita uma carta por pessoa e clube (teste em `sortitoutsiThousandExpansion.test.ts`), então Ícone num clube que a pessoa já tem melhora a carta existente em vez de criar outra. A regra de Ícone ≥ 91 vale para essas versões: quem já tinha carta de época mantém a dele e ganha uma segunda, em outro clube ou temporada. Nenhuma carta é rebaixada para seguir a nota de Ícone, que costuma ser menor que a do jogo. Quando a nota sobe, a diferença vai para os atributos principais da posição (teto 99; goleiro: defesa = nota + 4). Mudar nota ou raridade não exige migração: a conta guarda só o ID e a raridade sai da nota a cada carregamento.
- **Ícones novos** (`futwizIconsExpansion.ts`): só entram cartas do tipo "Icon" do FC 27 (ou FC 26) no futwiz, encontradas pelo sitemap. Promos ficam fora. Em 2026-11-14 os **Heróis** (ids 117588 e vizinhos no futwiz) também passaram a entrar quando são lendas aposentadas, com o retrato convertido para preto e branco e a nota mínima 88 (`catalogExpansion1000.ts`). Nota e atributos vêm da carta, com a regra acima; a foto é o rosto em sépia (`faces/<eaId>`). O clube é a passagem com mais jogos no Wikidata. Ficaram de fora por falta de fonte: Batistuta (sem rosto no CDN), os Heroes (Ginola, Forlán, Carragher, Okocha etc.) e quem não tem carta no FC 26/27 (Klinsmann, Ballack, Gascoigne, Redondo, Valderrama etc.). Em 2026-11-21 entraram Dudek, Jorge Campos e Makaay (Heróis, nota piso 88, retrato em preto e branco). Seguem sem rosto no CDN do futwiz e portanto fora: Dunga, Geoff Hurst, Kempes, Rummenigge, Rivellino, Hoeneß e Batistuta. Al-Owairan (Herói 85) foi descartado porque o rosto não pôde ser conferido. `euro-legends/futwiz_kluivert.webp` é uma arte de pose sem uso; não reaproveite.

- **Edições antigas (FIFA 10 e 11).** O CDN de faces do futwiz tem `fifa10` a `fifa15` (antes só se usava a partir da `fifa16`), então a lista `/players/fifa10/?page=N` do FIFA Index (8 páginas) e a `fifa11` (6) cobrem famosos de 2009/10 e 2010/11. Em 2026-11-21 só 7 pessoas com nota ≥ 82 não estavam no jogo, e 6 entraram em `fifaIndexEarly2010sExpansion.ts` (Anelka, Walter Samuel, Kolo Touré, Arshavin, Given, Ballack). Frey caiu por foto com camisa de outro clube. Antes de 2009 não há face em nenhuma fonte acessível (`fifa09` e anteriores respondem 404), então lendas de épocas anteriores só entram como Ícone ou Herói do FC 27.

## Lista antiga (meta: 2000 jogadores)

Fonte: FIFA Index (FIFA 12 a FIFA 23, overall >= 82). Foto: `https://images.fifaindex.com/fifa<ED>/players/<ID>.png`, edição = época/clube da carta. Em 2026-10-31 esse CDN passou a bloquear scripts (403). Dedupe contra o catálogo de então (1801 cartas).

206 candidatos | 88 pessoas novas | 118 versões novas de quem já existe

| # | Jogador | Clube | FIFA | OVR | ID | Tipo | Já tem no jogo |
|--|--|--|--|--|--|--|--|
| 1 | Aaron Ramsdale | Arsenal | 23 | 83 | 233934 | NOVO |  |
| 2 | Aaron Wan-Bissaka | Manchester United | 21 | 83 | 229880 | NOVO |  |
| 3 | Adam Lallana | Liverpool | 17 | 83 | 180819 | NOVO |  |
| 4 | Adil Rami | Valencia | 13 | 83 | 183280 | NOVO |  |
| 5 | Adrien Rabiot | Paris Saint-Germain | 19 | 83 | 210008 | VERSÃO NOVA | Marseille 2025/26 |
| 6 | Aiden McGeady | Spartak Moskva | 12 | 82 | 155885 | NOVO |  |
| 7 | Aleksandar Kolarov | Roma | 19 | 83 | 185103 | NOVO |  |
| 8 | Alessio Romagnoli | Milan | 19 | 83 | 210413 | NOVO |  |
| 9 | Alexandre Song | Arsenal | 12 | 82 | 157503 | NOVO |  |
| 10 | Alisson | Roma | 18 | 84 | 212831 | VERSÃO NOVA | Juventude 2025/26, Fluminense 2025/26, São Paulo 2025/26 |
| 11 | Allan | Napoli | 19 | 84 | 199914 | VERSÃO NOVA | Botafogo 2025/26, Corinthians 2025/26 |
| 12 | Álvaro Morata | Chelsea | 18 | 84 | 201153 | VERSÃO NOVA | Atlético Madrid 2023/24 |
| 13 | Anderson | Paris Saint-Germain | 13 | 84 | 146692 | VERSÃO NOVA | Palmeiras 2025/26, São Paulo 2025/26, Bragantino 2025/26 |
| 14 | André Silva | Eintracht Frankfurt | 21 | 84 | 228941 | VERSÃO NOVA | São Paulo 2025/26, Botafogo 2025/26, Ceará 2025/26 |
| 15 | Andrea Belotti | Torino | 18 | 82 | 208596 | NOVO |  |
| 16 | Andrea Pirlo | Juventus | 13 | 87 | 7763 | VERSÃO NOVA | Milan 2006/07 |
| 17 | Andrej Kramarić | Hoffenheim | 19 | 83 | 216354 | NOVO |  |
| 18 | Ángel Di María | Juventus | 23 | 84 | 183898 | VERSÃO NOVA | Bragantino 2025/26, Atlético Madrid 2019/20, Manchester United 2014/15 |
| 19 | Anthony Modeste | 1. FC Köln | 17 | 83 | 182212 | NOVO |  |
| 20 | Antonio Candreva | Lazio | 14 | 83 | 173221 | NOVO |  |
| 21 | Antonio Cassano | Milan | 12 | 84 | 7631 | NOVO |  |
| 22 | Antonio Di Natale | Udinese | 12 | 86 | 120274 | NOVO |  |
| 23 | Arda Turan | FC Barcelona | 17 | 84 | 143745 | VERSÃO NOVA | Atlético Madrid 2014/15 |
| 24 | Arthur Melo | FC Barcelona | 20 | 85 | 230658 | VERSÃO NOVA | Juventus 2009/10 |
| 25 | Ashley Williams | Everton | 17 | 83 | 163824 | VERSÃO NOVA | Athletic Bilbao 2025/26, Athletic Bilbao Athletic Bilbao |
| 26 | Asmir Begović | Stoke City | 14 | 82 | 172723 | VERSÃO NOVA | Bournemouth 2017/18 |
| 27 | Aymeric Laporte | Athletic Club | 17 | 84 | 212218 | VERSÃO NOVA | Manchester City 2019/20, Athletic Bilbao 2016/17 |
| 28 | Bacary Sagna | Arsenal | 12 | 83 | 163419 | NOVO |  |
| 29 | Ben Chilwell | Chelsea | 22 | 83 | 229984 | VERSÃO NOVA | Leicester City 2019/20 |
| 30 | Branislav Ivanović | Chelsea | 12 | 83 | 178372 | NOVO |  |
| 31 | Bruno Fernandes | Sporting CP | 19 | 85 | 212198 | VERSÃO NOVA | Bragantino 2025/26, Botafogo 2025/26, Internacional 2025/26 |
| 32 | Bruno Soriano | Villarreal | 17 | 84 | 184120 | NOVO |  |
| 33 | Carlos Bacca | Milan | 17 | 83 | 207664 | NOVO |  |
| 34 | Charles Aránguiz | Bayer Leverkusen | 20 | 83 | 199042 | NOVO |  |
| 35 | Christian Eriksen | Ajax | 14 | 84 | 190460 | VERSÃO NOVA | Inter Milan 2019/20, Tottenham 2018/19 |
| 36 | Clarence Seedorf | Botafogo | 13 | 82 | 1256 | VERSÃO NOVA | Milan 2006/07 |
| 37 | Claudio Bravo | FC Barcelona | 15 | 83 | 174543 | NOVO |  |
| 38 | Claudio Pizarro | Werder Bremen | 12 | 84 | 25420 | NOVO |  |
| 39 | Corentin Tolisso | Bayern München | 19 | 83 | 219683 | VERSÃO NOVA | Lyon 2026/27 |
| 40 | Dani Alves | Juventus | 17 | 84 | 146530 | VERSÃO NOVA | Sport 2025/26, São Paulo 2025/26, Barcelona 2010/11 |
| 41 | Daniel Agger | Liverpool | 12 | 83 | 152039 | NOVO |  |
| 42 | Danny | Zenit | 12 | 84 | 20800 | NOVO |  |
| 43 | Danny Ings | Southampton | 21 | 82 | 195859 | NOVO |  |
| 44 | Dante | Bayern München | 13 | 84 | 158625 | NOVO |  |
| 45 | Darren Bent | Aston Villa | 12 | 82 | 50598 | NOVO |  |
| 46 | David Luiz | Paris Saint-Germain | 17 | 84 | 179944 | VERSÃO NOVA | Ceará 2025/26, Juventude 2025/26, Fortaleza 2025/26 |
| 47 | Davinson Sánchez | Tottenham Hotspur | 19 | 83 | 220793 | VERSÃO NOVA | Santos 2025/26, Ceará 2025/26, Sevilla 2025/26 |
| 48 | Demba Ba | Newcastle United | 12 | 82 | 177134 | NOVO |  |
| 49 | Didier Drogba | Galatasaray | 14 | 84 | 31432 | VERSÃO NOVA | Chelsea 2011/12 |
| 50 | Diego | VfL Wolfsburg | 13 | 84 | 136138 | VERSÃO NOVA | São Paulo 2025/26, Botafogo 2025/26, Flamengo 2025/26 |
| 51 | Diego Godín | Inter | 20 | 87 | 182493 | VERSÃO NOVA | Atlético Madrid 2013/14 |
| 52 | Eden Hazard | Lille | 12 | 85 | 183277 | VERSÃO NOVA | Real Madrid 2019/20, Chelsea 2018/19, Borussia M'gladbach 2017/18 |
| 53 | Edin Džeko | Inter | 22 | 84 | 180930 | VERSÃO NOVA | Roma 2018/19 |
| 54 | Edinson Cavani | Napoli | 13 | 87 | 179813 | VERSÃO NOVA | PSG 2016/17, Manchester United 2020/21 |
| 55 | Emre Can | Borussia Dortmund | 23 | 83 | 208333 | NOVO |  |
| 56 | Erik Lamela | Roma | 13 | 82 | 170368 | VERSÃO NOVA | Tottenham 2018/19 |
| 57 | Éver Banega | Inter | 17 | 84 | 178562 | VERSÃO NOVA | Sevilla 2018/19 |
| 58 | Ezequiel Lavezzi | Napoli | 12 | 85 | 159065 | VERSÃO NOVA | PSG 2013/14 |
| 59 | Fabinho | Monaco | 18 | 84 | 209499 | VERSÃO NOVA | Bragantino 2025/26, Liverpool 2020/21 |
| 60 | Fabio Quagliarella | Juventus | 13 | 82 | 159261 | NOVO |  |
| 61 | Federico Chiesa | Juventus | 22 | 84 | 235805 | VERSÃO NOVA | Liverpool 2025/26 |
| 62 | Federico Fazio | Roma | 18 | 83 | 179847 | NOVO |  |
| 63 | Federico Marchetti | Lazio | 13 | 84 | 139668 | NOVO |  |
| 64 | Felipe Monteiro | Atlético de Madrid | 20 | 84 | 207863 | VERSÃO NOVA | Al Nassr 2024/25 |
| 65 | Fernando Reges | Sevilla | 22 | 84 | 184134 | NOVO |  |
| 66 | Fernando Torres | Chelsea | 12 | 84 | 49369 | VERSÃO NOVA | Internacional 2025/26, Aston Villa 2025/26, Barcelona 2025/26 |
| 67 | Filip Kostić | Juventus | 23 | 84 | 208574 | VERSÃO NOVA | Eintracht Frankfurt 2021/22 |
| 68 | Franck Kessié | Milan | 22 | 84 | 230938 | VERSÃO NOVA | Barcelona 2022/23 |
| 69 | Gareth Bale | Tottenham Hotspur | 13 | 86 | 173731 | VERSÃO NOVA | Real Madrid 2013/14 |
| 70 | Gary Cahill | Chelsea | 17 | 83 | 164468 | NOVO |  |
| 71 | Gary Medel | Inter | 17 | 82 | 193532 | NOVO |  |
| 72 | Giacomo Bonaventura | Milan | 17 | 83 | 189125 | NOVO |  |
| 73 | Giampaolo Pazzini | Inter | 12 | 84 | 137361 | NOVO |  |
| 74 | Givanildo Vieira de Souza | Zenit | 14 | 84 | 189362 | VERSÃO NOVA | Corinthians 2025/26, Fortaleza 2025/26, São Paulo 2025/26 |
| 75 | Gökhan Inler | Napoli | 13 | 82 | 158810 | NOVO |  |
| 76 | Gonzalo Higuaín | Chelsea | 19 | 87 | 167664 | VERSÃO NOVA | Juventus 2017/18, Napoli 2015/16 |
| 77 | Gylfi Sigurðsson | Swansea City | 17 | 82 | 184484 | VERSÃO NOVA | Everton 2018/19 |
| 78 | Hakim Ziyech | Chelsea | 21 | 84 | 208670 | VERSÃO NOVA | Ajax 2019/20 |
| 79 | Harry Maguire | Manchester United | 20 | 83 | 203263 | VERSÃO NOVA | Leicester City 2018/19 |
| 80 | Hatem Ben Arfa | Nice | 16 | 82 | 161648 | NOVO |  |
| 81 | Héctor Herrera | Atlético de Madrid | 20 | 82 | 156519 | VERSÃO NOVA | Bragantino 2025/26, Manchester United 2016/17, Porto 2018/19 |
| 82 | Hernanes | Lazio | 12 | 84 | 180432 | VERSÃO NOVA | São Paulo 2025/26 |
| 83 | Holger Badstuber | Bayern München | 13 | 82 | 192620 | NOVO |  |
| 84 | Hugo Lloris | Olympique Lyonnais | 12 | 86 | 167948 | VERSÃO NOVA | Tottenham 2018/19 |
| 85 | Idrissa Gueye | Paris Saint-Germain | 20 | 84 | 193474 | VERSÃO NOVA | Everton 2018/19 |
| 86 | Iker Muniain | Athletic Club | 22 | 84 | 189575 | VERSÃO NOVA | Athletic Bilbao 2016/17 |
| 87 | İlkay Gündoğan | Borussia Dortmund | 16 | 84 | 186942 | VERSÃO NOVA | Manchester City 2022/23 |
| 88 | Jack Wilshere | Arsenal | 12 | 82 | 189461 | VERSÃO NOVA | Bournemouth 2016/17 |
| 89 | Jackson Martínez | FC Porto | 15 | 83 | 196144 | VERSÃO NOVA | Vitória 2025/26, São Paulo 2025/26, Atlético Mineiro 2025/26 |
| 90 | Jadon Sancho | Manchester United | 22 | 85 | 233049 | VERSÃO NOVA | Borussia Dortmund 2020/21 |
| 91 | Jakub Błaszczykowski | Borussia Dortmund | 14 | 83 | 164994 | NOVO |  |
| 92 | James Milner | Manchester City | 12 | 82 | 138412 | VERSÃO NOVA | Liverpool 2018/19 |
| 93 | Javier Pastore | Paris Saint-Germain | 16 | 84 | 191180 | VERSÃO NOVA | Roma 2018/19 |
| 94 | Jefferson Farfán | Schalke 04 | 12 | 84 | 158133 | NOVO |  |
| 95 | Jérémy Toulalan | Monaco | 14 | 84 | 112253 | NOVO |  |
| 96 | Jermain Defoe | Tottenham Hotspur | 13 | 82 | 50542 | VERSÃO NOVA | Sunderland 2015/16 |
| 97 | João Moutinho | Wolverhampton | 20 | 84 | 162347 | VERSÃO NOVA | Monaco 2014/15 |
| 98 | Joe Gomez | Liverpool | 21 | 83 | 225100 | VERSÃO NOVA | Vasco 2025/26, Palmeiras 2025/26, Sport 2025/26 |
| 99 | Joleon Lescott | Manchester City | 12 | 82 | 138726 | NOVO |  |
| 100 | Jorginho | Arsenal | 23 | 84 | 205498 | VERSÃO NOVA | Flamengo 2025/26, Chelsea 2020/21 |
| 101 | Juan Mata | Chelsea | 14 | 87 | 178088 | VERSÃO NOVA | Manchester United 2018/19 |
| 102 | Kai Havertz | Bayer Leverkusen | 20 | 84 | 235790 | VERSÃO NOVA | Arsenal 2025/26 |
| 103 | Kai Havertz | Chelsea | 22 | 84 | 235790 | VERSÃO NOVA | Arsenal 2025/26 |
| 104 | Kalidou Koulibaly | Chelsea | 23 | 84 | 201024 | VERSÃO NOVA | Napoli 2019/20, Al Hilal 2023/24 |
| 105 | Kepa Arrizabalaga | Chelsea | 19 | 84 | 206585 | VERSÃO NOVA | Arsenal 2025/26 |
| 106 | Kevin De Bruyne | VfL Wolfsburg | 16 | 86 | 192985 | VERSÃO NOVA | Napoli 2025/26, Manchester City 2019/20 |
| 107 | Kévin Gameiro | Atlético de Madrid | 17 | 83 | 176600 | VERSÃO NOVA | PSG 2011/12 |
| 108 | Kevin Kampl | RB Leipzig | 19 | 83 | 195365 | NOVO |  |
| 109 | Kevin Mirallas | Everton | 17 | 82 | 172175 | NOVO |  |
| 110 | Kevin Volland | Monaco | 21 | 82 | 200610 | NOVO |  |
| 111 | Kevin-Prince Boateng | Milan | 12 | 83 | 173909 | VERSÃO NOVA | Bayern Munich 2016/17, Sassuolo 2018/19 |
| 112 | Kieran Trippier | Atlético de Madrid | 22 | 84 | 186345 | VERSÃO NOVA | Newcastle 2023/24 |
| 113 | Klaas-Jan Huntelaar | Schalke 04 | 12 | 84 | 148803 | NOVO |  |
| 114 | Konrad Laimer | RB Leipzig | 23 | 83 | 225375 | VERSÃO NOVA | Bayern Munich 2025/26 |
| 115 | Kostas Manolas | Napoli | 20 | 84 | 192774 | VERSÃO NOVA | Roma 2017/18 |
| 116 | Landon Donovan | LA Galaxy | 12 | 82 | 7743 | NOVO |  |
| 117 | Ledley King | Tottenham Hotspur | 12 | 82 | 50752 | NOVO |  |
| 118 | Leonardo Bonucci | Milan | 18 | 86 | 184344 | VERSÃO NOVA | Juventus 2016/17 |
| 119 | Leonardo Spinazzola | Roma | 22 | 83 | 202884 | NOVO |  |
| 120 | Loïc Rémy | Marseille | 12 | 82 | 179527 | NOVO |  |
| 121 | Lorenzo Insigne | Toronto FC | 22 | 84 | 198219 | VERSÃO NOVA | Napoli 2018/19 |
| 122 | Lorenzo Pellegrini | Roma | 22 | 83 | 228251 | NOVO |  |
| 123 | Lucas Biglia | Lazio | 17 | 82 | 158963 | NOVO |  |
| 124 | Lucas Hernández | Bayern München | 20 | 84 | 220814 | VERSÃO NOVA | Atlético Mineiro 2025/26, PSV 2025/26, Manchester United 2014/15 |
| 125 | Lucas Leiva | Lazio | 19 | 84 | 176266 | VERSÃO NOVA | Liverpool 2013/14 |
| 126 | Lucas Ocampos | Sevilla | 21 | 82 | 205632 | NOVO |  |
| 127 | Luis Díaz | FC Porto | 22 | 84 | 241084 | VERSÃO NOVA | São Paulo 2025/26, Santos 2025/26, Real Madrid 2025/26 |
| 128 | Luis Muriel | Atalanta | 21 | 82 | 199110 | VERSÃO NOVA | Sevilla 2018/19 |
| 129 | Luis Suárez | Nacional | 23 | 84 | 176580 | VERSÃO NOVA | Real Betis 2025/26, Sporting CP 2025/26, Real Madrid 2018/19 |
| 130 | Luka Modrić | Tottenham Hotspur | 12 | 86 | 177003 | VERSÃO NOVA | Milan 2025/26, Real Madrid 2017/18, Real Madrid Única |
| 131 | Lukas Podolski | 1. FC Köln | 12 | 83 | 150516 | NOVO |  |
| 132 | Maarten Stekelenburg | Roma | 12 | 84 | 2147 | NOVO |  |
| 133 | Mamadou Sakho | Crystal Palace | 17 | 82 | 183285 | VERSÃO NOVA | Liverpool 2014/15 |
| 134 | Marcos Acuña | Sevilla | 23 | 85 | 224334 | VERSÃO NOVA | Sporting CP 2018/19 |
| 135 | Marcus Rashford | Manchester United | 21 | 85 | 231677 | VERSÃO NOVA | Barcelona 2025/26 |
| 136 | Mario Gomez | Bayern München | 12 | 86 | 150418 | VERSÃO NOVA | Vasco 2025/26, Palmeiras 2025/26, Sport 2025/26 |
| 137 | Mario Gomez | Fiorentina | 14 | 84 | 150418 | VERSÃO NOVA | Vasco 2025/26, Palmeiras 2025/26, Sport 2025/26 |
| 138 | Mark van Bommel | Milan | 12 | 82 | 19765 | NOVO |  |
| 139 | Marko Arnautović | Stoke City | 17 | 82 | 184200 | NOVO |  |
| 140 | Martin Škrtel | Liverpool | 13 | 82 | 166706 | NOVO |  |
| 141 | Mateo Musacchio | Villarreal | 17 | 83 | 186547 | NOVO |  |
| 142 | Mathieu Valbuena | Marseille | 13 | 82 | 177326 | VERSÃO NOVA | Fenerbahçe 2018/19 |
| 143 | Matthijs de Ligt | Bayern München | 23 | 85 | 235243 | VERSÃO NOVA | Juventus 2021/22, Ajax 2018/19 |
| 144 | Mattia Perin | Genoa | 18 | 84 | 198009 | VERSÃO NOVA | Juventus 2018/19 |
| 145 | Mauro Icardi | Paris Saint-Germain | 20 | 86 | 201399 | VERSÃO NOVA | Inter Milan 2018/19, Galatasaray 2024/25 |
| 146 | Max Kruse | Werder Bremen | 19 | 83 | 183574 | NOVO |  |
| 147 | Medhi Benatia | Bayern München | 15 | 84 | 177509 | VERSÃO NOVA | Juventus 2018/19 |
| 148 | Mesut Özil | Real Madrid | 13 | 87 | 176635 | VERSÃO NOVA | Arsenal 2016/17 |
| 149 | Michel Bastos | Olympique Lyonnais | 12 | 84 | 139843 | VERSÃO NOVA | Botafogo 2025/26, Vasco 2025/26 |
| 150 | Miralem Pjanić | Roma | 16 | 84 | 180206 | VERSÃO NOVA | Juventus 2016/17 |
| 151 | Mirko Vučinić | Juventus | 13 | 83 | 106850 | NOVO |  |
| 152 | Miroslav Klose | Lazio | 13 | 84 | 11141 | VERSÃO NOVA | Bayern Munich 2013/14 |
| 153 | Morgan Schneiderlin | Manchester United | 16 | 82 | 177358 | NOVO |  |
| 154 | Naby Keïta | RB Leipzig | 18 | 83 | 220971 | NOVO |  |
| 155 | Nemanja Matić | Chelsea | 17 | 84 | 191202 | VERSÃO NOVA | Manchester United 2017/18 |
| 156 | Neven Subotić | Borussia Dortmund | 13 | 82 | 183556 | NOVO |  |
| 157 | Nicolás Tagliafico | Ajax | 20 | 83 | 211256 | NOVO |  |
| 158 | Niklas Süle | Borussia Dortmund | 23 | 85 | 212190 | VERSÃO NOVA | Bayern Munich 2019/20 |
| 159 | Nuri Şahin | Real Madrid | 12 | 82 | 170797 | NOVO |  |
| 160 | Olivier Giroud | Arsenal | 17 | 83 | 178509 | VERSÃO NOVA | Chelsea 2018/19 |
| 161 | Oscar | Shanghai SIPG | 20 | 84 | 188152 | VERSÃO NOVA | Chelsea 2014/15 |
| 162 | Óscar Cardozo | SL Benfica | 12 | 82 | 179752 | NOVO |  |
| 163 | Pablo Aimar | SL Benfica | 12 | 83 | 10959 | VERSÃO NOVA | Valencia 2003/04 |
| 164 | Piotr Zieliński | Napoli | 23 | 83 | 210406 | VERSÃO NOVA | Inter Milan 2025/26 |
| 165 | Presnel Kimpembe | Paris Saint-Germain | 21 | 83 | 225850 | NOVO |  |
| 166 | Quincy Promes | Spartak Moskva | 18 | 83 | 208808 | VERSÃO NOVA | Sevilla 2018/19 |
| 167 | Rafael van der Vaart | Hamburger SV | 13 | 84 | 45574 | NOVO |  |
| 168 | Ralf Fährmann | Schalke 04 | 17 | 84 | 179783 | NOVO |  |
| 169 | Raúl Jiménez | Wolverhampton | 21 | 84 | 204838 | VERSÃO NOVA | Bournemouth 2025/26, Wolves 2020/21, Manchester City 2011/12 |
| 170 | Riccardo Montolivo | Milan | 13 | 85 | 159287 | NOVO |  |
| 171 | Robert Lewandowski | Borussia Dortmund | 13 | 85 | 188545 | VERSÃO NOVA | Bayern Munich 2019/20, Barcelona 2022/23 |
| 172 | Roberto Soldado | Valencia | 12 | 84 | 146758 | NOVO |  |
| 173 | Robinho | Milan | 12 | 84 | 136144 | VERSÃO NOVA | Cruzeiro 2025/26, Santos 2025/26 |
| 174 | Ronaldinho | Flamengo | 12 | 84 | 28130 | VERSÃO NOVA | Barcelona 2005/06, Atlético Mineiro 2013, Barcelona Única |
| 175 | Ronaldo Aparecido Rodrigues Naldo | VfL Wolfsburg | 16 | 84 | 171919 | NOVO |  |
| 176 | Rúben Dias | Benfica | 21 | 85 | 239818 | VERSÃO NOVA | Manchester City 2022/23, Bayern Munich 2012/13, Barcelona 2022/23 |
| 177 | Salvatore Sirigu | Paris Saint-Germain | 13 | 84 | 168435 | VERSÃO NOVA | Torino 2018/19 |
| 178 | Sami Khedira | Real Madrid | 13 | 84 | 179846 | VERSÃO NOVA | Juventus 2018/19 |
| 179 | Samuel Eto'o | Anzhi Makhachkala | 12 | 87 | 9676 | VERSÃO NOVA | Manchester City 2025/26, Barcelona 2008/09, Borussia Dortmund 2018/19 |
| 180 | Sandro Tonali | Milan | 23 | 84 | 241096 | VERSÃO NOVA | Newcastle 2025/26 |
| 181 | Santi Cazorla | Málaga | 12 | 84 | 146562 | VERSÃO NOVA | Arsenal 2014/15, Villarreal 2006/07 |
| 182 | Scott Parker | Tottenham Hotspur | 12 | 83 | 8517 | NOVO |  |
| 183 | Sébastien Haller | Ajax | 22 | 82 | 205693 | NOVO |  |
| 184 | Serge Aurier | Paris Saint-Germain | 17 | 82 | 197853 | VERSÃO NOVA | Tottenham 2018/19 |
| 185 | Shinji Kagawa | Manchester United | 13 | 83 | 189358 | VERSÃO NOVA | Borussia Dortmund 2018/19 |
| 186 | Simon Mignolet | Liverpool | 14 | 82 | 173426 | NOVO |  |
| 187 | Stefan de Vrij | Lazio | 18 | 84 | 198176 | VERSÃO NOVA | Inter Milan 2019/20 |
| 188 | Stephan El Shaarawy | Milan | 13 | 82 | 190813 | NOVO |  |
| 189 | Stephan Lichtsteiner | Juventus | 17 | 83 | 108080 | NOVO |  |
| 190 | Stevan Jovetić | Fiorentina | 13 | 84 | 181820 | NOVO |  |
| 191 | Steve Mandanda | Marseille | 12 | 84 | 163705 | VERSÃO NOVA | Crystal Palace 2016/17 |
| 192 | Steven Berghuis | Ajax | 22 | 82 | 200260 | NOVO |  |
| 193 | Steven N'Zonzi | Sevilla | 17 | 83 | 187936 | NOVO |  |
| 194 | Stewart Downing | Liverpool | 12 | 82 | 54013 | NOVO |  |
| 195 | Thiago Motta | Paris Saint-Germain | 14 | 83 | 49370 | VERSÃO NOVA | Flamengo 2025/26 |
| 196 | Thomas Delaney | Borussia Dortmund | 21 | 82 | 193283 | NOVO |  |
| 197 | Thomas Lemar | Monaco | 18 | 83 | 213565 | VERSÃO NOVA | Atlético Madrid 2018/19 |
| 198 | Thomas Vermaelen | Arsenal | 12 | 82 | 157304 | NOVO |  |
| 199 | Tim Wiese | Werder Bremen | 12 | 83 | 53012 | NOVO |  |
| 200 | Timo Horn | 1. FC Köln | 18 | 84 | 200316 | NOVO |  |
| 201 | Timo Werner | Chelsea | 21 | 84 | 212188 | VERSÃO NOVA | RB Leipzig 2019/20 |
| 202 | Toni Kroos | Bayern München | 13 | 84 | 182521 | VERSÃO NOVA | Real Madrid 2017/18 |
| 203 | Vincent Enyeama | Lille | 17 | 82 | 139968 | NOVO |  |
| 204 | Virgil van Dijk | Southampton | 18 | 84 | 203376 | VERSÃO NOVA | Liverpool 2018/19 |
| 205 | Xherdan Shaqiri | Stoke City | 17 | 82 | 193348 | VERSÃO NOVA | Liverpool 2018/19 |
| 206 | Youri Tielemans | Leicester City | 22 | 84 | 216393 | VERSÃO NOVA | Aston Villa 2025/26 |

## Rodada de 2026-11-21: famosos em clubes novos

- Critério do usuário (correção no mesmo dia): qualidade vence cota, só nomes conhecidos, confirmar que a pessoa não tem carta naquele clube e que clube, época e camisa da foto batem. A meta de 100 foi abandonada, entraram 81 novas e 3 melhoradas.
- Fonte: listas `/players/fifa10` a `/players/fifa23` do FIFA Index, **sem barra final** (`?page=N` com barra devolve sempre a página 1), 14 páginas por edição. Cruzamento com o catálogo por EA ID e por sobrenome mais inicial, clube canônico pelos aliases.
- Conferências que derrubaram candidatos: foto com camisa de outro clube (cerca de metade), clube da página da edição diferente da lista (De Bruyne no Wolfsburg, Draxler, Gosens) e carta já existente no mesmo clube (Navas no Sevilla e no City, Coutinho, Neymar, Cristiano).
- Arquivos: `fifaIndexEarly2010sExpansion.ts` (6, FIFA 10 e 11) e `fifaIndexFamousClubsExpansion.ts` (70, FIFA 10 a 23). Fotos em `client/public/players/fifaindex-famous/<eaId>_<edição>.webp`.
- **Ronaldinho no Milan 2009/10 foi balanceado à mão (pedido do usuário, 2026-11-21):** a nota da fonte (84, ataque, passe 55) deixava a carta atrás do Atlético Mineiro (86) e do Flamengo (84). Ficou CAM, nota 87 e passe e visão de meia, acima dos outros dois e abaixo do Barcelona 2005/06 (94). É a única carta dessa rodada com valores diferentes da fonte.
- **Auditoria de 2026-11-21 (todas as 3.176 cartas):** a nota de cada carta foi comparada com a média ponderada dos atributos da posição, e as versões da mesma pessoa foram comparadas entre si. O único defeito sistemático eram 12 cartas novas de FIFA 10 e 11, cujo grupo "PAS" da página é fraco para meias (Ballack 84 com passe 57). Passe e visão foram recalculados para bater com a nota, com teto de 88 para Beckham e David Silva. O resto dos avisos são meias de força de 2025/26 vindos do Sortitoutsi (McTominay, Joelinton, Kone) e laterais e goleiros brasileiros, coerentes com a fonte, e cartas de fase tardia mais altas que a de pico (Mahrez, Xhaka), que repetem a nota real da época.
