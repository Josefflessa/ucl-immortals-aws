# Expansão do catálogo: +1.000 cartas

**Data**: 2026-11-14 · **Status**: implementado em 2026-11-14 (1.021 cartas em `shared/game/players/catalogExpansion1000.ts`, retratos em `client/public/players/expansion-1000/`). As seções abaixo registram a análise e o plano originais, e a última descreve o que foi feito.

## Pedido

Adicionar 1.000 cartas ou mais, com mais diversidade e equilíbrio: ligas que ainda não existem no jogo, mais lendárias e imortais (não só ouro para baixo) e versões de jogadores que já existem em clubes e épocas que ainda faltam. Fontes: Sortitoutsi, FIFA Index e Futwiz.

## Diagnóstico do catálogo atual

Medido em 2026-11-14 com `pnpm catalog --stats` e um script temporário sobre `PLAYER_SOURCES` e `UNIQUE_CARDS`.

- **2.090 cartas, 1.799 pessoas, 148 clubes.**
- **Raridade:** 1.052 ouro, 622 prata, 196 bronze, 184 lendárias, 24 imortais. As Únicas são um tipo à parte (12 em `UNIQUE_CARDS`, mais as dos banners e eventos, como `banner2UniqueCards` com 19) e não contam como imortais. O `pnpm catalog --stats` só enxerga as 12 de `UNIQUE_CARDS`.
- **Liga do clube:** Brasileirão 758 (36%), Premier League 400, Serie A 249, La Liga 244, Bundesliga 170, Ligue 1 107, Primeira Liga 42, Eredivisie 26, Arábia Saudita 24, Süper Lig 20. Todo o resto tem 10 cartas ou menos: MLS 8, Liga Profesional 3, Championship 3, Bélgica 2, Áustria 2, Serie B 2, Liga MX 1, J1 1, Escócia 0.
- **Achado importante:** a Argentina tem 129 cartas por nacionalidade, mas só 3 por liga. O mesmo vale para Uruguai (46), Colômbia (44), Chile, Equador e Paraguai. Os jogadores existem, mas os clubes de origem não. Isso pesa também no Álbum e na química de clube.
- **Posição:** CB 340, CAM 323, ST 309, CDM 223, LW 191, GK 167, CM 151, LB 137, RW 130, RB 119. Está razoável. Faltam laterais e pontas.
- **Época:** 1.031 cartas são 2025/26. Entre 2011 e 2024 há 40 a 80 por ano, e antes de 2010 quase nada. As lendárias por década: 1950 a 1980 (23), 1990 (25), 2000 (46), 2010 (73), 2020 (32).
- **Nota:** o miolo é 78 a 86 (mais de 1.000 cartas). Entre 88 e 93 há pouco mais de 180, e imortal (94+) existe só em 24 cartas de Ícones e lendas.

## Fontes e acesso (testado em 2026-11-14)

| Fonte | `curl` | Navegador do app | Serve para |
|--|--|--|--|
| FIFA Index | 403 | abre | Lista de jogadores por edição (50 por página, ID, nome, posição, nação, clube, nota). Ficha de cada pessoa com todas as edições e passagem por clubes. 44 ligas na edição FC 27 (incluindo Argentina, MLS, Liga MX, Bélgica, Escócia, Suíça, Dinamarca, Suécia, Noruega, Polônia, Romênia, Áustria, K League, A-League, China, Índia, Segundas divisões). Atributos de cada versão. |
| Sortitoutsi | 403 | abre | Listas `football-manager-2026-best-*-position` (120 por página, com clube, nação, CA e PA). Cobre ligas e clubes que o EA não tem, como a Rússia e a Ucrânia atuais ou divisões brasileiras inferiores. Rosto recortado por ID (`iconface` é pequeno demais, os cut-outs já são usados nos lotes anteriores). |
| Futwiz | 403 | não testado | Só o CDN de rostos responde a `curl` (`cdn.futwiz.com/assets/img/<edição>/faces/<eaId>.png`, 200 em fc26, fc27 e fifa16). O `robots.txt` proíbe as listas. Ícones e Heroes pelo sitemap. |

O fluxo completo (coleta, receptor local, seleção, foto da versão certa, revisão) já existe como scripts na skill `ucl-immortals-add-players` e foi usado nos lotes `fifaIndex2000` e `fifaIndex3000`. Não precisa ser reinventado, só ampliado com cotas por liga e por raridade.

## Decisões do usuário (2026-11-14)

- **Ligas:** priorizar as **principais ligas que ainda faltam** e, nas ligas que já existem, trazer os jogadores interessantes que ainda não estão no jogo. Ligas pequenas ou exóticas ficam por último.
- **Imortais:** não precisam ter 94 real. Podem ficar perto disso ou entrar pelo nome e pela importância do jogador.
- **Foto:** só foto padrão (rosto recortado, como as cartas atuais). Nada de arte cortada abaixo do ombro, pose diferente ou estilo de carta Única, nem para lendas e imortais.
- A Única é um tipo de carta à parte e nunca conta como imortal.

## Meta proposta (cerca de 1.000 cartas)

| Bloco | Cartas | Como entra |
|--|--|--|
| **A. Lendas e Ícones** (88+) | 250 | Versões de pico e Ícones do FC 27 e FC 26 (Futwiz, sitemap). Lendas de época sem versão ainda (anos 90 e 2000 de Premier, Serie A, La Liga, Eredivisie, Argentina e Brasil). Todas lendárias (88+). |
| **B. Imortais** | 25 a 40 | Os nomes maiores, com nota próxima de 94 ou mais, sempre com foto padrão. Quem não chegar perto de 94 fica lendário. |
| **C. Versões novas de quem já existe** | 200 | Mesma pessoa em clube e época que ainda faltam, de 80 a 93. Pico em clubes onde o jogador brilhou (ex.: Di María no Benfica, Suárez no Ajax, Hazard no Lille). |
| **D. Ligas ausentes** | 450 | Argentina 50, MLS 40, Liga MX 40, Portugal 40, Eredivisie 30, Bélgica 30, Turquia 30, Escócia 20, Arábia 20, Suíça, Áustria, Dinamarca, Suécia, Noruega, Polônia e Grécia 60, Rússia e Ucrânia 30, Ásia e Oceania 25, segundas divisões da Inglaterra, Itália, França e Alemanha 40, outros sul-americanos 50. Notas 72 a 86, com os melhores de cada liga em 84 a 88. |
| **E. Promessas e posições raras** | 50 | Laterais e pontas, para equilibrar posição. |

Resultado esperado: lendárias e imortais de 208 para uns 480, e o Brasileirão cai de 36% para cerca de 24% do catálogo. Distribuição por raridade final é consequência da nota real, não uma cota artificial.

## Plano em ondas

Ondas de 150 a 250 cartas, cada uma com aprovação do usuário antes de entrar.

1. **Onda 0 (preparação):** exportar o índice (`pnpm catalog --index`), definir as ligas e os clubes novos, confirmar quais já têm escudo. Decisões abertas abaixo.
2. **Onda 1 (lendas e imortais, blocos A e B):** os mais visíveis e os de menor risco de erro de identidade. Valida o processo de foto com camisa certa.
3. **Onda 2 (versões, bloco C):** reaproveita escudos que já existem, quase sem clube novo.
4. **Ondas 3 a 5 (ligas, bloco D):** uma ou duas ligas por onda, para o escudo e os metadados de clube caberem numa revisão só.
5. **Onda 6 (bloco E e fechamento):** ajustes de posição e dedupe final.

Em cada onda: coleta (FIFA Index e Sortitoutsi) → seleção com cotas → atributos → foto com camisa conferida → dupla checagem de duplicatas → página de revisão → só os aprovados vão para um arquivo novo em `shared/game/players/`, fotos em `client/public/players/` e escudos em `client/public/crests/`.

## Pontos que precisam de cuidado

- **Atrito da foto:** cerca de metade das candidatas sobrevive à regra "foto mostra o clube certo". Para 1.000 cartas, o funil de candidatas é de uns 1.700 a 2.000. Ligas pequenas têm menos faces no CDN, então a meta de cada liga pode cair.
- **Escudos:** pelo critério dos blocos D, são uns 80 a 120 clubes novos. Cada um precisa de arquivo em `client/public/crests/<id>.webp`, entrada em `shared/game/crests.ts` e país e liga em `CLUB_METADATA_OVERRIDES` (`client/src/lib/clubCatalog.ts`). Sem isso `buildPlayerCatalog` lança erro. Escudos vêm da Wikipedia e são hospedados localmente.
- **Álbum:** clube com 10 ou mais cartas ganha página própria e recompensa de clube. Dezenas de clubes novos mudam o tamanho do Álbum, a conta de "completar" e o conteúdo de `clubRewards`. Confirmar com o usuário o que acontece com recompensas de clubes novos antes da Onda 3.
- **Equilíbrio do jogo:** o draft e os pacotes sorteiam do catálogo, e a curva dos bots foi calibrada por simulação (`docs/DIFICULDADE_BOTS.md`). Mais cartas 88+ aumentam a chance de elencos fortes. Rodar a simulação de calibração depois da Onda 1 e depois da última.
- **Química:** clube 3, nação 2, país 1. Ligas novas ampliam as combinações. Nada a mudar, só conferir que novos países aparecem corretamente.
- **Peso dos assets:** os retratos atuais somam 43 MB para 2.090 cartas. Mais 1.000 em WebP 180 px devem somar uns 20 MB, dentro do que o Worker de assets aceita. Conferir o `_headers` de cache.
- **Contas existentes:** o catálogo é só aditivo, IDs novos e estáveis, sem migração. Não renomear IDs antigos.
- **Direitos e robôs:** respeitar `Crawl-delay` de 2 s do FIFA Index (cerca de 3.000 requisições, uma hora e meia de coleta) e não usar as listas do Futwiz.
- **Dados do FC 27:** transferências recentes vêm só da fonte e não puderam ser conferidas em outro lugar.

## Decisões que dependem do usuário

1. Meta exata e ordem das ondas (as acima são sugestões).
2. Ligas prioritárias e quais ficam de fora (por exemplo China, Índia e A-League).
3. Quais nomes entram como imortais (lista proposta por mim, aprovada por você).
4. Como aprovar 1.000 cartas: revisar tudo, ou revisar só os blocos A, B e C inteiros e uma amostra do bloco D.
5. Recompensa e página no Álbum para os clubes novos.

## Ligas confirmadas e Japão (2026-11-14)

- **Principais ligas que faltam (ordem de prioridade):** Argentina (FIFA Index id 353), MLS (39, mais fraca hoje, com 8 cartas), Liga MX (341), Bélgica (4), Escócia (50), Championship (14), Serie B (32), mais o **Japão**. Ligas de segunda linha ficam para uma onda posterior: Dinamarca, Suécia, Noruega, Polônia, Suíça, Áustria, K League, A-League, China, Índia.
- **Japão:** a J1 League (id 349) só existe no FIFA Index até o FIFA 21 (não aparece no FC 26 nem no FC 27), então as cartas serão de versões antigas (Iniesta, Vermaelen, Podolski e semelhantes no Vissel Kobe, Kashima, Kawasaki, Yokohama F·Marinos, Urawa, Gamba e outros). As notas ficam em maioria prata, com poucos ouros. Complementar com o Sortitoutsi para o elenco atual se faltar gente.
- **Lendas em preto e branco** são aceitas. Pose ou arte cortada abaixo do ombro não.
- Estrutura de URL do FIFA Index útil para a coleta: `/leagues/<id>-<slug>/<edição>` lista os clubes e seus jogadores, `/players/<edição>?page=N` lista por nota.

## Estado da execução (2026-11-14)

O usuário pediu os 1.000 de uma vez, então o plano em ondas virou **uma revisão única**. Resultado pronto para aprovação, nada no jogo ainda: **1.002 cartas**, sendo 453 das ligas novas (Argentina, MLS, Liga MX, Japão, Bélgica, Escócia, Championship, Serie B), 516 de ligas que o jogo já tinha (Premier, La Liga, Serie A, Bundesliga, Ligue 1, Portugal, Holanda, Turquia, Arábia, Rest of World, Dinamarca, Suíça, Polônia, Suécia, Noruega, Áustria, Coreia, China, Romênia) e 33 lendas em preto e branco. Por raridade: 1 imortal (Cristiano Ronaldo, Juventus 2018/19, nota 94), 33 lendárias (todas as lendas novas, piso 88), 379 ouro, 484 prata e 105 bronze. São 73 clubes novos com escudo.

- **Lendárias e imortais ficaram abaixo do esperado.** A fonte real é pequena: o FIFA Index só traz jogadores atuais, e as notas reais 88+ de homens quase todas já estão no jogo. Os Ícones e Heróis do Futwiz (ids 111558–112149 e 117588–117622 do futwiz) renderam 48 nomes que ainda não estavam no jogo, e 33 têm foto utilizável. Faltam por não existirem no FC 27 (Platini, Di Stéfano, Zoff, Scirea, Banks, Klinsmann, Ballack, Guardiola e outros) ou por não terem face no CDN (Rivellino, Batistuta, Dunga, Hurst, Kempes, Makaay, Hoeneß, Rummenigge). Goleiros lendários (Dudek, Campos, Howard) ficaram fora porque a página do Futwiz não traz os atributos de goleiro.
- **Mulheres:** a lista global do FIFA Index mistura futebol feminino com os mesmos nomes de clube. 66 jogadoras foram removidas. Só entram jogadores que aparecem nas listas de ligas masculinas.
- **Fotos:** só face recortada. As lendas vêm em preto e branco (Heróis convertidos para o mesmo tom dos Ícones). Cartas cuja foto mostra a camisa de outro clube foram descartadas.

## Resultado final (2026-11-14)

- **Aprovado pelo usuário e integrado: 1.021 cartas.** Saíram da revisão 4 cartas de nota baixa, 2 duplicatas que o catálogo já tinha sem EA ID (Cristiano Ronaldo na Juventus 2018/19 e Škriniar na Inter 2021/22) e a lista passou por correção de 35 nomes de registro e de 80 sobrenomes iguais entre pessoas diferentes (viraram "Nome Sobrenome").
- **Japoneses (25 cartas de 12 jogadores):** Kamada, Doan, Endo, Morita, Minamino, Tomiyasu, Ueda, Maeda, Hiroki e Junya Ito, Sakai, Itakura, Tanaka, Nagatomo, Yoshida, Sugawara e Mitoma, mais Nakata (lenda) e as cartas do J1 até o FIFA 21.
- **Catálogo:** 3.130 entradas, 2.598 pessoas distintas, 216 clubes com cartas e 95 com página própria no Álbum (eram 47 de 121). Recompensas de clube são geradas no código a partir do escudo, então os clubes novos já têm moldura e capa.
- **Registro de clubes:** 61 escudos novos em `client/public/crests/`, grupos em `shared/game/crests.ts` e país e liga em `client/src/lib/clubCatalog.ts`. 18 bandeiras novas em `client/public/flags/` e entradas em `NATION_CODES` (`PlayerCard.tsx`).
- **Testes:** `shared/game/players/catalogExpansion1000.test.ts` cobre retrato, escudo, EA ID, repetição, raridade, atributos e a nota mínima das lendas. O teste de identidades do `sortitoutsiThousandExpansion.test.ts` exige que nenhum clube tenha dois jogadores com o mesmo nome curto (por isso o Sven Bender virou "Sven Bender").
- **Pendente de decisão do usuário:** imortais por nome (hoje só Cristiano existiria e ele já estava no jogo), lendas sem foto (Rivellino, Batistuta, Dunga, Hurst, Kempes, Makaay, Hoeneß, Rummenigge) e goleiros lendários (Dudek, Campos, Howard).
